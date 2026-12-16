const fs=require('fs');
module.exports=function(file,id){const s=fs.readFileSync(file,'utf8');const m=s.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'));return m[1];}
