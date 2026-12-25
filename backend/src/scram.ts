import {createHash,createHmac,pbkdf2Sync,randomBytes} from 'node:crypto'

// Postgres acepta el verificador ya calculado: la contraseña no viaja en el SQL ni queda en sus registros.
export function scram(password:string,salt=randomBytes(16),iterations=4096){
 const salted=pbkdf2Sync(password,salt,iterations,32,'sha256')
 const hmac=(text:string)=>createHmac('sha256',salted).update(text).digest()
 const stored=createHash('sha256').update(hmac('Client Key')).digest('base64')
 return `SCRAM-SHA-256$${iterations}:${salt.toString('base64')}$${stored}:${hmac('Server Key').toString('base64')}`
}
