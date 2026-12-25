import 'reflect-metadata'
import {BadRequestException,Body,ConflictException,Controller,Delete,ForbiddenException,Get,HttpCode,Module,Param,
 ParseUUIDPipe,Patch,Post,Put,Req,Res,UnauthorizedException,UseGuards} from '@nestjs/common'
import {NestFactory} from '@nestjs/core'
import {Throttle,ThrottlerGuard,ThrottlerModule} from '@nestjs/throttler'
import {json,raw,type Request,type Response,type NextFunction} from 'express'
import {readFile,convertAll,targets,targetKeys,maxBytes,ImportError} from './importer.js'
import {z} from 'zod'
import {Store,type User} from './store.js'
import {can,type Module as Area} from './permissions.js'

export type Options={origin:string,secureCookie:boolean,loginLimit?:number}
const cookie='arcm_session'
const email=z.string().trim().max(254).email()
const name=z.string().trim().min(1).max(100)
export const password=z.string().min(8).max(128)
const credentials=z.object({email,password:z.string().min(1).max(128)}).strict()
const account=z.object({name,email,password,role:z.enum(['owner','admin','coach'])}).strict()
const archer=z.object({
 id:z.string().uuid().optional(),
 info:z.record(z.string().max(60),z.string().max(2000))
  .refine(i=>!!i.Nombre?.trim()&&!!i.Apellidos?.trim()&&(!i.Nacimiento||/^\d{4}-\d{2}-\d{2}$/.test(i.Nacimiento))),
 kits:z.array(z.record(z.string(),z.unknown())).max(20),
 primary:z.number().int().min(0).max(19)
}).strict()
const active=z.object({active:z.boolean()}).strict()
const cells=z.array(z.string().max(2000)).max(100)
const table=z.object({headers:cells,rows:z.array(cells).max(20000),
 mapping:z.array(z.string().refine(t=>targetKeys.has(t))).max(100),includeDuplicates:z.boolean().optional()}).strict()

function parse<T>(schema:z.ZodType<T>,body:unknown):T{
 const result=schema.safeParse(body)
 if(!result.success)throw new BadRequestException('Revisa los datos enviados')
 return result.data
}
const tokenOf=(req:Request)=>new RegExp(`(?:^|; )${cookie}=([a-f0-9]{64})(?:;|$)`).exec(req.headers.cookie??'')?.[1]

export async function appFor(store:Store,options:Options){
 const cookieOptions={httpOnly:true,sameSite:'lax' as const,secure:options.secureCookie,path:'/'}

 @Controller('api')
 class Api{
  constructor(private store:Store){}
  private async user(req:Request){
   const token=tokenOf(req)
   const user=token?await this.store.session(token):null
   if(!user)throw new UnauthorizedException()
   return user
  }
  private async allow(req:Request,area:Area,action:string){
   const user=await this.user(req)
   if(!can(user.role,area,action))throw new ForbiddenException()
   return user
  }
  // La academia sale siempre de la sesión, nunca de la petición.
  private async inside(req:Request,area:Area,action:string){
   const user=await this.allow(req,area,action)
   const id=user.role==='superadmin'?user.acting:user.academyId
   if(!id)throw new ConflictException('Elige una academia')
   const academy=await this.store.academy(id)
   if(!academy)throw new ForbiddenException()
   return {user,academy}
  }
  private async profile(user:User){
   const id=user.role==='superadmin'?user.acting:user.academyId
   const academy=id?await this.store.academy(id):null
   return {name:user.name,role:user.role,academy:academy?{id:academy.id,name:academy.name}:null}
  }

  @Get('health') health(){return this.store.health()}

  @Post('login') @HttpCode(200) @UseGuards(ThrottlerGuard) @Throttle({default:{limit:options.loginLimit??8,ttl:60000}})
  async login(@Body() body:unknown,@Res({passthrough:true}) res:Response){
   const input=parse(credentials,body)
   const token=await this.store.login(input.email,input.password)
   if(!token)throw new UnauthorizedException('Correo o contraseña incorrectos')
   res.cookie(cookie,token,{...cookieOptions,maxAge:8*3600*1000})
   return this.profile((await this.store.session(token))!)
  }
  @Post('logout') @HttpCode(200)
  async logout(@Req() req:Request,@Res({passthrough:true}) res:Response){
   const token=tokenOf(req)
   if(token)await this.store.logout(token)
   res.clearCookie(cookie,cookieOptions)
   return {ok:true}
  }
  @Get('me') async me(@Req() req:Request){return this.profile(await this.user(req))}

  @Post('context') @HttpCode(200)
  async context(@Req() req:Request,@Body() body:unknown){
   const user=await this.allow(req,'academies','manage')
   const {academyId}=parse(z.object({academyId:z.string().uuid().nullable()}).strict(),body)
   await this.store.enter(user,tokenOf(req)!,academyId)
   return this.profile({...user,acting:academyId})
  }
  @Get('academies') async academies(@Req() req:Request){
   await this.allow(req,'academies','manage')
   return this.store.academies()
  }
  @Get('dashboard') async dashboard(@Req() req:Request){
   await this.allow(req,'academies','manage')
   return this.store.dashboard()
  }
  @Post('academies') async createAcademy(@Req() req:Request,@Body() body:unknown){
   const user=await this.allow(req,'academies','manage')
   return this.store.createAcademy(user,parse(z.object({name}).strict(),body).name)
  }
  @Patch('academies/:id/active') async academyActive(@Req() req:Request,@Param('id',ParseUUIDPipe) id:string,@Body() body:unknown){
   const user=await this.allow(req,'academies','manage')
   await this.store.setAcademyActive(user,id,parse(active,body).active)
   return {ok:true}
  }

  @Patch('academies/:id/name') async academyName(@Req() req:Request,@Param('id',ParseUUIDPipe) id:string,@Body() body:unknown){
   const user=await this.allow(req,'academies','manage')
   await this.store.renameAcademy(user,id,parse(z.object({name}).strict(),body).name)
   return {ok:true}
  }

  @Get('users') async users(@Req() req:Request){
   const {academy}=await this.inside(req,'users','manage')
   return this.store.users(academy.id)
  }
  @Post('users') async createUser(@Req() req:Request,@Body() body:unknown){
   const {user,academy}=await this.inside(req,'users','manage')
   const input=parse(account,body)
   // Solo el superadministrador nombra Dueños.
   if(input.role==='owner'&&user.role!=='superadmin')throw new ForbiddenException()
   return this.store.addAccount(academy.id,input.role,input.name,input.email,input.password)
  }

  @Post('import/read') @HttpCode(200) async importRead(@Req() req:Request){
   await this.inside(req,'archers','write')
   if(!Buffer.isBuffer(req.body))throw new BadRequestException('Envía el archivo')
   try{return {targets,sheets:await readFile(req.body,String(req.query.name??''))}}
   catch(error){
    if(error instanceof ImportError)throw new BadRequestException(error.message)
    throw error
   }
  }
  private async plan(req:Request,body:unknown){
   const {academy}=await this.inside(req,'archers','write')
   const {headers,rows,mapping,includeDuplicates}=parse(table,body)
   const items=convertAll(headers,rows,mapping).map(item=>({...item,
    errors:item.errors.length||archer.safeParse(item.data).success?item.errors:['Hay un dato demasiado largo o no válido']}))
   const good=items.filter(i=>!i.errors.length)
   const found=await this.store.duplicates(academy,good.map(i=>i.data))
   const duplicate=new Map(good.map((item,i)=>[item,found[i]]))
   return {academy,includeDuplicates,items:items.map(item=>({...item,duplicate:duplicate.get(item)??null}))}
  }
  @Post('import/check') @HttpCode(200) async importCheck(@Req() req:Request,@Body() body:unknown){
   const {items}=await this.plan(req,body)
   return {items:items.map(({data,errors,duplicate},row)=>({row,errors,duplicate,
    name:[data.info.Nombre,data.info.Apellidos].filter(Boolean).join(' '),birth:data.info.Nacimiento??''}))}
  }
  @Post('import/commit') @HttpCode(200) async importCommit(@Req() req:Request,@Body() body:unknown){
   const {academy,items,includeDuplicates}=await this.plan(req,body)
   const good=items.filter(i=>!i.errors.length)
   const chosen=good.filter(i=>includeDuplicates||!i.duplicate)
   await this.store.addArchers(academy,chosen.map(i=>i.data))
   return {created:chosen.length,duplicates:good.length-chosen.length,errors:items.length-good.length}
  }

  @Get('roster') async roster(@Req() req:Request){
   return this.store.roster((await this.inside(req,'roster','read')).academy)
  }
  @Get('archers') async archers(@Req() req:Request){
   return this.store.archers((await this.inside(req,'archers','read')).academy)
  }
  @Post('archers') async addArcher(@Req() req:Request,@Body() body:unknown){
   const {academy}=await this.inside(req,'archers','write')
   const {id,...data}=parse(archer,body)
   return this.store.addArcher(academy,data,id)
  }
  @Put('archers/:id') async updateArcher(@Req() req:Request,@Param('id',ParseUUIDPipe) id:string,@Body() body:unknown){
   const {academy}=await this.inside(req,'archers','write')
   const {id:_,...data}=parse(archer,body)
   return this.store.updateArcher(academy,id,data)
  }
  @Patch('archers/:id/active') async archerActive(@Req() req:Request,@Param('id',ParseUUIDPipe) id:string,@Body() body:unknown){
   const {academy}=await this.inside(req,'archers','toggle')
   return this.store.setArcherActive(academy,id,parse(active,body).active)
  }
  @Delete('archers/:id') async removeArcher(@Req() req:Request,@Param('id',ParseUUIDPipe) id:string){
   const {academy}=await this.inside(req,'archers','remove')
   return this.store.removeArcher(academy,id)
  }
 }

 @Module({imports:[ThrottlerModule.forRoot([{ttl:60000,limit:120}])],controllers:[Api],providers:[{provide:Store,useValue:store}]})
 class App{}
 const app=await NestFactory.create(App,{logger:['error']})
 app.use((req:Request,res:Response,next:NextFunction)=>{
  res.setHeader('Cache-Control','no-store')
  if(!['GET','HEAD'].includes(req.method)&&req.headers.origin!==options.origin){res.status(403).json({message:'Origen no permitido'});return}
  next()
 })
 // Solo la importación admite cuerpos grandes.
 // Se envuelven: si Nest los reconoce por su nombre, omite su propio lector de JSON.
 const file=raw({type:'application/octet-stream',limit:maxBytes}),large=json({limit:'20mb'})
 app.use('/api/import/read',(req:Request,res:Response,next:NextFunction)=>file(req,res,next))
 app.use(['/api/import/check','/api/import/commit'],(req:Request,res:Response,next:NextFunction)=>large(req,res,next))
 return app
}
