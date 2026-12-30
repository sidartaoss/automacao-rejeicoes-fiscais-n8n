const assert=require('node:assert/strict'),w=require('./workflows/gmail-telegram.json')
const nodes=Object.fromEntries(w.nodes.map(n=>[n.name,n]))
const cache={}
function simulate(body,gmail,tg){
 let current='Entrada',data={body},validated
 const sent=[]
 for(let i=0;i<15;i++){
  const n=nodes[current]
  let out=0
  if(n.type.endsWith('.code')){
   data=Function('$json','$getWorkflowStaticData','$',n.parameters.jsCode)(data,()=>cache,()=>({first:()=>({json:validated})}))[0].json
   if(current==='Validar')validated=data
  }else if(n.type.endsWith('.if')){
   const expr=n.parameters.conditions.conditions[0].leftValue.slice(3,-2)
   out=Function('$json','return '+expr)(data)?0:1
  }else if(['Gmail','Telegram'].includes(current)){
   if(current==='Telegram')assert.ok(data.texto.includes(body.eventoId)&&data.texto.includes(String(body.codigo)))
   sent.push(current)
   data=current==='Gmail'?gmail:tg
   if(data.error)out=1
  }else if(current==='Responder')return [data.http,sent,data.duplicado]
  current=w.connections[current].main[out][0].node
 }
 throw Error('ciclo')
}
const err={error:true},email={id:'mock'},msg={ok:true,result:{message_id:123}}
for(const c of [203,204,539]){
 const e=require('./exemplos/rejeicao-'+c+'.json')
 assert.deepEqual(simulate({...e,simulacao:false}),[400,[],undefined])
 assert.deepEqual(simulate(e,err),[503,['Gmail'],undefined])
 assert.deepEqual(simulate(e,email,err),[503,['Gmail','Telegram'],undefined])
 assert.deepEqual(simulate(e,email,{}),[503,['Telegram'],undefined])
 assert.deepEqual(simulate(e,email,msg),[200,['Telegram'],false])
 assert.deepEqual(simulate(e,email,msg),[200,[],true])
 assert.deepEqual(simulate({...e,eventoId:require('crypto').randomUUID()},email,msg),[200,['Gmail','Telegram'],false])
 console.log(c,'7 cenarios OK')
}
assert.equal(nodes.Telegram.parameters.chatId,'')
assert.equal(nodes.Gmail.parameters.sendTo,'')
assert.equal(w.active,false)
