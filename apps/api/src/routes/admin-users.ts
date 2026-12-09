import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { findSession, prisma } from "../lib/auth";
import { isAdminEmail } from "../lib/admin-auth";
const COOKIE = "esim_session";
async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
 const token=(request as any).cookies?.[COOKIE]; if(!token){await reply.code(401).send({error:"Не авторизован"});return null;}
 const session=await findSession(token); if(!session||session.expiresAt<=new Date()){await reply.code(401).send({error:"Не авторизован"});return null;}
 if(!isAdminEmail(session.user.email)){await reply.code(403).send({error:"Недостаточно прав"});return null;}
 reply.header("Cache-Control","no-store, private"); return session.user;
}
export async function adminUserRoutes(app: FastifyInstance) {
 app.get("/api/admin/users/:id",async(request,reply)=>{
  const actor=await requireAdmin(request,reply); if(!actor)return;
  const id=(request.params as {id:string}).id;
  const user=await prisma.user.findUnique({where:{id},select:{
   id:true,email:true,name:true,createdAt:true,updatedAt:true,agreedAt:true,blockedAt:true,blockedReason:true,
   orders:{orderBy:{createdAt:"desc"},take:100,select:{id:true,status:true,total:true,productId:true,productName:true,quantity:true,fulfillmentStatus:true,createdAt:true,payment:{select:{status:true,amount:true,currency:true,paidAt:true}},esims:{select:{id:true,status:true,remoteItemId:true,createdAt:true}}}},
  }});
  if(!user)return reply.code(404).send({error:"Пользователь не найден"});
  const esims=await prisma.esim.findMany({where:{userId:id},orderBy:{createdAt:"desc"},take:100,select:{id:true,orderId:true,status:true,remoteItemId:true,createdAt:true}});
  return {...user,esims,orders:user.orders.map(order=>({...order,total:order.total?.toString()??null,payment:order.payment?{...order.payment,amount:order.payment.amount.toString()}:null}))};
 });
 app.patch("/api/admin/users/:id/status",async(request,reply)=>{
  const actor=await requireAdmin(request,reply); if(!actor)return;
  const id=(request.params as {id:string}).id;
  const body=request.body&&typeof request.body==="object"&&!Array.isArray(request.body)?request.body as Record<string,unknown>:{};
  if(typeof body.blocked!=="boolean")return reply.code(400).send({error:"Поле blocked должно быть boolean"});
  if(id===actor.id&&body.blocked)return reply.code(400).send({error:"Нельзя заблокировать собственный аккаунт администратора"});
  const reason=typeof body.reason==="string"?body.reason.trim().slice(0,500):"";
  if(body.blocked&&reason.length<3)return reply.code(400).send({error:"Укажите причину блокировки (не менее 3 символов)"});
  const target=await prisma.user.findUnique({where:{id},select:{id:true,email:true,blockedAt:true}});
  if(!target)return reply.code(404).send({error:"Пользователь не найден"});
  if(body.blocked&&isAdminEmail(target.email))return reply.code(403).send({error:"Нельзя блокировать аккаунт администратора"});
  if(Boolean(target.blockedAt)===body.blocked&&(!body.blocked||target.blockedAt))return {id:target.id,email:target.email,blockedAt:target.blockedAt,blockedReason:body.blocked?reason:null,changed:false};
  const blockedAt=body.blocked?(target.blockedAt??new Date()):null, blockedReason=body.blocked?reason:null;
  const updated=await prisma.$transaction(async tx=>{
   const result=await tx.user.update({where:{id},data:{blockedAt,blockedReason},select:{id:true,email:true,blockedAt:true,blockedReason:true}});
   if(body.blocked)await tx.session.deleteMany({where:{userId:id}});
   await tx.adminAuditLog.create({data:{actorEmail:actor.email,action:body.blocked?"USER_BLOCKED":"USER_UNBLOCKED",entityType:"User",entityId:id,details:{email:target.email,reason:blockedReason}}});
   return result;
  });
  return updated;
 });
}
