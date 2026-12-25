import 'reflect-metadata'
import {Body,Controller,Get,Post,Headers,Param,Module,UnauthorizedException,ForbiddenException,BadRequestException,ConflictException,ParseUUIDPipe} from '@nestjs/common'
import {NestFactory,APP_GUARD} from '@nestjs/core'
import {ThrottlerModule,ThrottlerGuard,Throttle} from '@nestjs/throttler'
import {randomBytes,createHash} from 'node:crypto'
import {hash,verify} from 'argon2'
import {z} from 'zod'
import {connect,Store} from './db'

const login=z.object({email:z.string().trim().email().max(254).toLowerCase(),password:z.string().min(1).max(128)})
const account=login.extend({password:z.string().min(15).max(128),name:z.string().trim().min(1).max(100),role:z.enum(['owner','admin','coach'])}).strict()
const digest=(token:string)=>createHash('sha256').update(token).digest('hex')
const dummy=hash(randomBytes(32))
function token(header:string){
 if(!/^Bearer [a-f0-9]{64}$/.test(header))throw new UnauthorizedException()
 return digest(header.slice(7))
}

@Controller('api')
class Api{
 constructor(private store:Store){}
 private async actor(header:string){
  const actor=await this.store.session(token(header))
  if(!actor)throw new UnauthorizedException()
  return actor
 }
 private async scope(header:string,id:string,users=false){
  const actor=await this.actor(header)
  if(users&&!['root','owner'].includes(actor.role))throw new ForbiddenException()
  if(actor.role!=='root'&&actor.academyId?.toLowerCase()!==id.toLowerCase())throw new ForbiddenException()
  const [academy]=await this.store.academies(id)
  if(!academy)throw new ForbiddenException()
  return {actor,academy}
 }
 @Get('health')
 health(){return this.store.health()}
 @Post('login')
 @Throttle({default:{limit:8,ttl:60000}})
 async login(@Body() body:unknown){
  const input=login.safeParse(body)
  if(!input.success)throw new BadRequestException()
  const user=await this.store.account(input.data.email)
  const valid=await verify(user?.passwordHash??await dummy,input.data.password)
  if(!valid||!user)throw new UnauthorizedException()
  const accessToken=randomBytes(32).toString('hex')
  await this.store.issue(user.id,digest(accessToken))
  return {accessToken,expiresIn:28800}
 }
 @Post('logout')
 async logout(@Headers('authorization') auth:string){
  await this.store.revoke(token(auth))
  return {ok:true}
 }
 @Get('me')
 async me(@Headers('authorization') auth:string){
  const user=await this.actor(auth)
  return {user,academies:await this.store.academies(user.role==='root'?null:user.academyId)}
 }
 @Get('academies/:id/places')
 async places(@Headers('authorization') auth:string,@Param('id',ParseUUIDPipe) id:string){
  const {academy}=await this.scope(auth,id)
  return this.store.places(academy.code)
 }
 @Get('academies/:id/users')
 async users(@Headers('authorization') auth:string,@Param('id',ParseUUIDPipe) id:string){
  await this.scope(auth,id,true)
  return this.store.users(id)
 }
 @Post('academies/:id/users')
 async create(@Headers('authorization') auth:string,@Param('id',ParseUUIDPipe) id:string,@Body() body:unknown){
  const {actor}=await this.scope(auth,id,true)
  const input=account.safeParse(body)
  if(!input.success)throw new BadRequestException()
  const {role,name,email,password}=input.data
  if(role==='owner'&&actor.role!=='root')throw new ForbiddenException()
  try{return await this.store.add(id,name,email,role,await hash(password))}
  catch(e:any){if([2601,2627].includes(e.number))throw new ConflictException();throw e}
 }
}
export async function appFor(store:Store){
 @Module({imports:[ThrottlerModule.forRoot([{ttl:60000,limit:120}])],controllers:[Api],
  providers:[{provide:Store,useValue:store},{provide:APP_GUARD,useClass:ThrottlerGuard}]})
 class App{}
 const app=await NestFactory.create(App,{logger:false})
 app.use((_req:unknown,res:{setHeader:(k:string,v:string)=>void},next:()=>void)=>{
  res.setHeader('Cache-Control','no-store')
  next()
 })
 return app
}
async function start(){
 const master=await connect()
 const arcum=await connect('ARCM_ARCUM')
 const app=await appFor(new Store(master,new Map([['ARCUM',arcum]])))
 await app.listen(Number(process.env.PORT||3000),'127.0.0.1')
}
if(require.main===module)start().catch(()=>{console.error('No se pudo iniciar ARCM. Verifica SQL Server y el puerto.');process.exit(1)})
