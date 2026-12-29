const assert=require('node:assert/strict'),w=require('./workflows/gmail.json')
const cache={},node=name=>w.nodes.find(n=>n.name===name)
function run(name,json,prev){return Function('$json','$getWorkflowStaticData','$',node(name).parameters.jsCode)(json,()=>cache,()=>({first:()=>({json:prev})}))[0].json}
for(const code of [203,204,539]){
 const body=require('./exemplos/rejeicao-'+code+'.json'),check=()=>run('Validar',{body})
 const v=check()
 assert.equal(v.enviar,true);assert.ok(v.html.includes(String(code)));assert.ok(v.html.includes(body.eventoId))
 assert.equal(run('Falha',{}).http,503);assert.equal(run('Confirmar',{},v).http,503);assert.equal(check().enviar,true)
 const ok=run('Confirmar',{id:'mock'},v)
 assert.equal(ok.eventoId,body.eventoId);assert.equal(ok.http,200);assert.equal(check().duplicado,true)
 for(const invalid of [{simulacao:false},{pedido:0},{eventoId:'-'.repeat(36)},{codigo:999},{to:'outro'},{ambiente:'PRODUCAO'}])
 assert.equal(run('Validar',{body:{...body,...invalid}}).http,400)
 console.log(code,'OK')
}
for(const conn of Object.values(w.connections)) for(const edge of conn.main.flat())assert.ok(node(edge.node))
assert.equal(node('Gmail').parameters.sendTo,'')
assert.equal(w.connections.Gmail.main[1][0].node,'Falha')
assert.equal(node('Entrada').parameters.authentication,'headerAuth')
assert.equal(w.active,false)
