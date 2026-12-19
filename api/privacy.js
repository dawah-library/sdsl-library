// إشعار الخصوصية: يُخدَم من الدالة لأن Pages يحوّل ملف .html الثابت بـ 308 فيقع في قالب التطبيق فتظهر الرئيسية مكانه.
// يقدّم privacy.html حرفيًّا كما هو — لا تغيير في النص ولا في عنوان التواصل ولا في معالجة البيانات.
const fs = require("../lib/fs"), path = require("path");
module.exports = (req, res) => {
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.setHeader("cache-control", "public, max-age=0, s-maxage=3600");
  res.status(200).end(fs.readFileSync(path.join(process.cwd(), "privacy.html"), "utf8"));
};
