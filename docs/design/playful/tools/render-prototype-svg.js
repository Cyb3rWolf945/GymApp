// Generic static renderer for the prototype's DC components: props list from argv as JSON, writes SVG.
const fs=require('fs');const [,,file,outdir,combos]=process.argv;const src=fs.readFileSync(file,'utf8');
const tpl=src.match(/<svg[\s\S]*<\/svg>/)[0];
const code=src.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
class DCLogic{constructor(p){this.props=p;this.state={}}setState(){}}
const Component=new Function('DCLogic',code+'\nreturn Component;')(DCLogic);
fs.mkdirSync(outdir,{recursive:true});
const ev=(scope,e)=>{try{return new Function(...Object.keys(scope),'return ('+e+');')(...Object.values(scope))}catch(err){return undefined}};
function render(s,scope){
  s=s.replace(/<sc-for list="\{\{([^}]*)\}\}" as="(\w+)"[^>]*>([\s\S]*?)<\/sc-for>/g,(m,e,as,body)=>(ev(scope,e.trim())||[]).map(it=>render(body,{...scope,[as]:it})).join(''));
  for(let i=0;i<5;i++) s=s.replace(/<sc-if value="\{\{([^}]*)\}\}"[^>]*>((?:(?!<sc-if)[\s\S])*?)<\/sc-if>/g,(m,e,body)=>ev(scope,e.trim())?body:'');
  return s.replace(/\{\{([^}]*)\}\}/g,(m,e)=>{const r=ev(scope,e.trim());return r==null?'':String(r)});
}
for(const [name,props] of Object.entries(JSON.parse(combos))){
  const v=new Component(props).renderVals();
  let s=render(tpl,v).replace(/ class="[^"]*"/,'').replace(/width="100%" height="100%"/,'xmlns="http://www.w3.org/2000/svg"').replace(/\n\s*\n/g,'\n');
  if(!s.includes('xmlns')) s=s.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');
  fs.writeFileSync(`${outdir}/${name}.svg`,s);
}
