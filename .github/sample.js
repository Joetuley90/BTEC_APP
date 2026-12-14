// Synthetic browser preview only. This adapter never ships with the PHP app.
(() => {
  const values = new Map();
  window.previewStore = {
    getItem:key=>values.get(key) ?? null, setItem:(key,value)=>values.set(key,String(value)),
    removeItem:key=>values.delete(key)
  };
  const me = {name:"Alex Taylor",email:"teacher@example.invalid",role:"teacher",dept:"demo",
    college:"preview",deptName:"Digital & Esports",rooms:{},demo:true};
  const record = data => ({json:JSON.stringify(data)});
  const group = {id:"g1",name:"Level 3 Esports",marks:{},learners:[
    {id:"l1",name:"Zoë Reed",ref:"0043"}, {id:"l2",name:"Amira Khan",ref:"0078"},
    {id:"l3",name:"Ben Ellis",ref:"0021"},{id:"l4",name:"Mia West",ref:"0054"}
  ]};
  const docs = {
    "data/users/teacher/learners/g1":record(group),
    "data/users/teacher/settings/nextapp":record({qsHide:true,slots:{},prep:{}}),
    "lessons/design":{title:"From concept to prototype",unit:"Unit 9",course:"Esports",
      lesson:JSON.stringify({id:"design",title:"From concept to prototype",meta:{unit:"Unit 9",course:"Esports"},
        objectives:{all:"Sketch a game loop",most:"Test an idea",some:"Justify a change"},starter:{title:"What brings a player back?"}})}
  };
  const start = new Date();
  const tt = {live:{courses:[{id:"es",group:group.name,from:start.toLocaleDateString("sv-SE")}],
    staff:[me],sessions:[{id:"demo1",course:"es",day:(start.getDay()+6)%7,start:"09:00",
      end:"10:30",room:"Studio 2",staff:me.email},{id:"demo2",course:"es",day:(start.getDay()+6)%7,
      start:"13:00",end:"15:00",room:"Studio 1",staff:me.email}]}};
  const respond = (value,status=200) => new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json"}});
  window.fetch = async (url,opts={}) => {
    const a = new URL(url,location.href).searchParams.get("a");
    const body = JSON.parse(opts.body || "{}");
    if(a==="set"){ docs[body.path]=body.data; return respond({ok:true}); }
    if(a==="del"){ delete docs[body.path]; return respond({ok:true}); }
    const answers = {me:{me}, config:{}, all:{docs},ttget:{data:record(tt)},deptget:{docs:[]},deptsubjects:{depts:[]}};
    return Object.hasOwn(answers,a) ? respond(answers[a]) : respond({error:"Preview only. This needs a staging server."},503);
  };
  document.addEventListener("click",e=>{
    const link=e.target.closest("a[href]");
    if(link && !link.getAttribute("href").startsWith("#")) e.preventDefault();
  },true);
})();
