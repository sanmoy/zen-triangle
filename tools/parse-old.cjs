const fs=require('fs');
function parse(file, prefix){
  const src=fs.readFileSync(file,'utf8');
  const re=new RegExp('function ('+prefix+'_?\\d+)\\(\\)\\s*\\{([\\s\\S]*?)\\n\\}','g');
  const out={};let m;const issues=[];
  while((m=re.exec(src))){
    const name=m[1]; const num=name.startsWith(prefix+'_')?-parseInt(name.slice(prefix.length+1)):parseInt(name.slice(prefix.length));
    const slots=[];
    for(let line of m[2].split('\n')){
      line=line.replace(/\/\/.*$/,'').trim(); if(!line) continue;
      let r;
      if((r=line.match(/^(?:topElement = )?elementArray\[(\d+)\] = (\w+)Element;$/))){slots[+r[1]]={p:r[2],ops:[],pos:null,fixed:false,order:+r[1]};continue}
      if((r=line.match(/^elementArray\[(\d+)\]\.(.*);$/))){
        const s=slots[+r[1]], st=r[2]; let q;
        if((q=st.match(/^rotate\(([\d.]+)\)$/))) {if(s.fixed||s.pos&&0)issues.push(name+' op after');s.ops.push(['r',+q[1]]);if(s.fixed)issues.push(name+': rotate after disable')}
        else if(st==='flipElement()') {s.ops.push(['f']);if(s.fixed)issues.push(name+': flip after disable')}
        else if(st==='disable = true') s.fixed=true;
        else if((q=st.match(/^posinArray = (\d+)$/))) {if(+q[1]!==+r[1])issues.push(name+': posinArray mismatch')}
        else if((q=st.match(/^setPos\(holes\[(\d+)\]\[(\d+)\]\.xcor - calib \/ 2, holes\[(\d+)\]\[(\d+)\]\.ycor - calib \/ 2\)$/))){if(q[1]!==q[3]||q[2]!==q[4])issues.push(name+' hole mismatch');if(s.fixed)issues.push(name+': setPos after disable');s.pos=['h',+q[1],+q[2]];s.posAt=s.ops.length}
        else if((q=st.match(/^setPos\(WIDTH \/ 2 ([+-]) ([\d.]+ \* )?calib, HEIGHT \/ 2 ([+-]) ([\d.]+ \* )?calib\)$/))){if(s.fixed)issues.push(name+': setPos after disable');const dx=(q[1]==='-'?-1:1)*(q[2]?parseFloat(q[2]):1),dy=(q[3]==='-'?-1:1)*(q[4]?parseFloat(q[4]):1);s.pos=['c',dx,dy];s.posAt=s.ops.length}
        else issues.push(name+': unknown '+st);
        continue}
      issues.push(name+': unparsed '+line);
    }
    if(slots.length!==12||slots.some(x=>!x))issues.push(name+': slots '+slots.length);
    const ps=new Set(slots.map(s=>s&&s.p)); if(ps.size!==12)issues.push(name+': dup pieces');
    slots.forEach(s=>{if(s&&!s.pos)issues.push(name+': no pos '+s.p)});
    out[num]=slots;
  }
  return {out,issues};
}
module.exports=parse;
if(require.main===module){
  const base=require('path').join(__dirname,'../../zen-triangle-web/js/');
  const g=parse(base+'stages.js','game'), s=parse(base+'solutions.js','sol');
  const keys=o=>Object.keys(o).map(Number).sort((a,b)=>a-b);
  console.log('stages',keys(g.out).length,keys(g.out)[0],keys(g.out).slice(-1)[0],'issues',g.issues.length,g.issues.slice(0,20));
  console.log('sols',keys(s.out).length,keys(s.out)[0],keys(s.out).slice(-1)[0],'issues',s.issues.length,s.issues.slice(0,20));
  // which stage nums exist in switch
  const sw=fs.readFileSync(base+'stages.js','utf8').match(/case (-?\d+):\s*game_?(\d+)/g);console.log('switch cases',sw.length);
  const bad=sw.filter(c=>{const q=c.match(/case (-?\d+):\s*game(_?)(\d+)/);return (+q[1])!==(q[2]?-q[3]:+q[3])});console.log('mismatched cases',bad);
  const sw2=fs.readFileSync(base+'solutions.js','utf8').match(/case (-?\d+):\s*sol_?(\d+)/g);const bad2=sw2.filter(c=>{const q=c.match(/case (-?\d+):\s*sol(_?)(\d+)/);return (+q[1])!==+q[3]});console.log('sol cases',sw2.length,'mismatch',bad2);
  const freeFixed=[];for(const k of keys(g.out))g.out[k].forEach(x=>{if(x.fixed&&x.pos[0]==='c')freeFixed.push(k+':'+x.p)});console.log('fixed but center-positioned',freeFixed);
  const solC=[];for(const k of keys(s.out))s.out[k].forEach(x=>{if(x.pos[0]==='c')solC.push(k+':'+x.p+JSON.stringify(x.pos))});console.log('solution center-positioned',solC);
}
