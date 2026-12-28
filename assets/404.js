// صفحات الموقع المولّدة تخدمها دالة لها حصة يومية؛ فإن نفدت وصل الزائر إلى 404.html، فيُنقل رابط الصفحة المعروف إلى التطبيق نفسه (ملفات ثابتة بلا حصة)
(function () {
  var p = location.pathname;
  if (/^\/(book|author|authors|library|search|articles|fatawa|hadith|mushaf|shubuhat|post|posts|paths|about|talaea|khutab|mawsua|majalla|tafrighat|tashjir)(\/|$)/.test(p) && !/\.[a-z0-9]{2,5}$/i.test(p)) location.replace("/#" + p + location.search);
})();
