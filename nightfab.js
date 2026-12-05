/* زر القراءة الليلية داخل شاشات القراءة (الكتاب والمصحف والحديث والمقالة وخطب الجمعة والفتوى): بنقرة واحدة نهاري/ليلي، مرتبط بنظام المظهر نفسه */
(function(){
  var R=/^#\/(book|mushaf|hadith|article|khutab|khutba|fatwa|fatawa|ithra|tafrighat|majalla)(\/|$|\?)/;
  var b=document.createElement("button");b.id="nightfab";b.type="button";b.setAttribute("data-act","theme");b.hidden=true;
  var MOON='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>';
  var SUN='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  function dark(){var t=document.documentElement.dataset.theme;return t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)}
  function sync(){var h=location.hash&&location.hash.length>2?location.hash:"#"+location.pathname;var on=R.test(h);document.body.classList.toggle("rt-mushaf",/^#\/mushaf(\/|$|\?)/.test(h));b.hidden=!on;if(!on)return;var d=dark();b.innerHTML=d?SUN:MOON;var l=d?"قراءة نهارية":"قراءة ليلية";b.setAttribute("aria-label",l);b.title=l}
  function init(){document.body.appendChild(b);sync();addEventListener("hashchange",sync);addEventListener("popstate",sync);var u=location.href;setInterval(function(){if(location.href!==u){u=location.href;sync()}},500);new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme","data-skin"]})}
  if(document.body)init();else addEventListener("DOMContentLoaded",init);
})();
