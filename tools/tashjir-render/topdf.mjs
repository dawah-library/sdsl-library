import puppeteer from 'puppeteer-core';
const [,, htmlPath, pdfPath, land]=process.argv;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],headless:'new'});
const p=await b.newPage();
await p.goto('file://'+htmlPath,{waitUntil:'load',timeout:120000});
await p.evaluateHandle('document.fonts.ready');
await p.pdf({path:pdfPath,width:land==='1'?'1123px':'794px',height:land==='1'?'794px':'1123px',printBackground:true,preferCSSPageSize:true});
await b.close();console.log('ok',pdfPath);
