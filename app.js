(function(){
var $=function(i){return document.getElementById(i)},C=window.CsvCleaner,rows=null,delim=",",out="";
function load(text){
  $("input").dataset.last=text;delim=C.detectDelimiter(text);rows=C.parseCSV(text,delim);var h=rows[0]||[],box=$("colopts");box.innerHTML="";
  if(!h.length)return;
  function sel(id,label,extra){var d=document.createElement("div");d.innerHTML='<label class="opt">'+label+'<select id="'+id+'"><option value="-1">(none)</option>'+h.map(function(n,i){return '<option value="'+i+'">'+esc(n||"Column "+(i+1))+'</option>'}).join("")+'</select></label>';box.appendChild(d)}
  sel("c_name","Fix name capitalization in:");sel("c_date","Convert dates to YYYY-MM-DD in:");sel("c_split","Split full name into first/last:");sel("c_dd","Remove duplicates by column (blank = whole row):");
  var d=document.createElement("div");d.innerHTML='<label class="opt">Ambiguous dates are<select id="c_order"><option value="dmy">day first (31/12/2024)</option><option value="mdy">month first (12/31/2024)</option></select></label>';box.appendChild(d);
  var q=new URLSearchParams(location.search);
  var p=location.pathname;if(/date/.test(p)){guess("c_date",/date|joined|created|dob|birth/i)}if(/split/.test(p)){guess("c_split",/name/i)}if(/remove-dup/.test(p)){guess("c_dd",/e-?mail/i)}
}
function guess(id,re){var s=$(id),h=rows[0];for(var i=0;i<h.length;i++){if(re.test(h[i])){s.value=i;return}}}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function val(id){var e=$(id);return e?+e.value:-1}
$("file").addEventListener("change",function(e){var f=e.target.files[0];if(!f)return;var r=new FileReader();r.onload=function(){$("input").value=r.result;load(r.result)};r.readAsText(f)});
$("input").addEventListener("change",function(){load($("input").value)});
$("run").addEventListener("click",function(){
  var t=$("input").value;if(!t.trim())return;load2(t);
});
function load2(t){
  if(!rows||$("input").dataset.last!==t){load(t)}
  var nm=val("c_name"),dt=val("c_date"),sp=val("c_split"),dd=val("c_dd");
  var res=C.clean(rows,{trim:$("o_trim").checked,emptyRows:$("o_empty").checked,dedupe:$("o_dedupe").checked,dedupeCol:dd,lowerEmails:$("o_email").checked,titleNames:nm>=0?[nm]:[],dates:dt>=0?[dt]:[],dateOrder:$("c_order").value,splitName:sp});
  out=C.toCSV(res.rows,delim);var L=res.log,items=[];
  function add(n,s){if(n)items.push("<li>"+n+" "+s+"</li>")}
  add(L.trimmed,"cells had extra spaces fixed");add(L.emptyRowsRemoved,"empty rows removed");add(L.duplicatesRemoved,"duplicate rows removed");add(L.emailsLowered,"emails lowercased");add(L.namesFixed,"names re-capitalized");add(L.datesFixed,"dates converted");add(L.datesSkipped,"date cells left unchanged (not a recognizable date)");add(L.namesSplit,"names split");
  if(!items.length)items.push("<li>Nothing to change with the selected options.</li>");
  items.push("<li>"+(res.rows.length-1)+" data rows in the cleaned file</li>");
  $("log").innerHTML=items.join("");
  $("preview").innerHTML="<table>"+res.rows.slice(0,51).map(function(r,i){var tag=i?"td":"th";return "<tr>"+r.map(function(v){return "<"+tag+">"+esc(v)+"</"+tag+">"}).join("")+"</tr>"}).join("")+"</table>";
  $("result").hidden=false;$("dl").disabled=false;$("cp").disabled=false;
}
$("dl").addEventListener("click",function(){var b=new Blob([out],{type:"text/csv"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="cleaned.csv";document.body.appendChild(a);a.click();a.remove()});
$("cp").addEventListener("click",function(){if(navigator.clipboard)navigator.clipboard.writeText(out).then(function(){$("cp").textContent="Copied"})});
})();
