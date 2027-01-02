// رموز التنسيق الشاردة لا تظهر للقارئ، والعلامات الصحيحة وكلام الكتاب لا يُمسان: node tools/test-marks.js
const fs=require("fs"),path=require("path"),R=path.join(__dirname,".."),src=fs.readFileSync(path.join(R,"app.js"),"utf8");
const noMarks=new Function(src.match(/const noMarks=.*;/)[0]+"return noMarks")();
const C=[["@@   \n@@@@","\n"],["##قال القرطبي","قال القرطبي"],["## ##مسألة","## مسألة"],["## @@ والعمل","## والعمل"],["# @@",""],["# @@@@د - مواقف","# د - مواقف"],["كلام ٤٧@@","كلام ٤٧"],
 ["## عنوان","## عنوان"],["@@ وسط السطر","@@ وسط السطر"],["@@@@| الآية | المعنى |","| الآية | المعنى |"],["a@b.com","a@b.com"],["#وسم","#وسم"],["##","##"]];
let bad=C.filter(([a,b])=>noMarks(a)!==b).map(([a,b])=>JSON.stringify([a,b,noMarks(a)]));
const g=JSON.parse(fs.readFileSync(path.join(R,"data/text-gate.json"))),L=s=>s.replace(/[#@\s]/g,"");
for(const i of Object.keys(g.open)){let d;try{d=JSON.parse(fs.readFileSync(path.join(R,"data/books",i+".json")))}catch(e){continue}
 (d.pages||[]).forEach((t,n)=>{t=t||"";const x=noMarks(t);if(L(x)!==L(t))bad.push(i+":"+(n+1)+" تغيّر الكلام");if(/^[ \t]*@[@ \t]*$|@{3,}|^[ \t]*##[^\s#]/m.test(x))bad.push(i+":"+(n+1)+" بقي رمز")})}
if(bad.length){console.error(bad.slice(0,20).join("\n"));process.exit(1)}console.log("رموز التنسيق: سليمة");
