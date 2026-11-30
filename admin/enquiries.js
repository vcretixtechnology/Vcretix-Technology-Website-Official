const states=["new","contacted","in_progress","converted","closed"];
const label=value=>String(value||"").replaceAll("_"," ");
export async function openEnquiries(host, api){
 const loading=host.querySelector("[role=status]");
 try{
  const {enquiries}=await api("/api/admin/enquiries");
  if(!host.isConnected)return;
  const grid=host.querySelector(".enquiry-results"),search=host.querySelector("[type=search]"),status=host.querySelector("[name=status]"),service=host.querySelector("[name=service]");
  function opt(select,value,text){const item=new Option(text,value);select.append(item);}
  for(const state of states)opt(status,state,label(state));
  for(const name of [...new Set(enquiries.map(row=>row.service))].sort())opt(service,name,name);
  const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
  function render(){
   grid.replaceChildren();
   const terms=search.value.trim().toLowerCase();
   const rows=enquiries.filter(row=>(!status.value||status.value===row.status)&&(!service.value||service.value===row.service)&&
      [row.reference,row.full_name,row.email,row.phone,row.requirements].some(value=>String(value).toLowerCase().includes(terms)));
   loading.textContent=rows.length?rows.length+" enquiries shown":"No matching enquiries.";
   for(const row of rows){
    const entry=node("article","");entry.className="panel";
    entry.append(node("h2",row.full_name),node("p",row.reference+" · "+new Date(row.created_at).toLocaleString()),
      node("p",row.email+" · "+row.phone),node("p",row.service),node("p",row.requirements),node("p","Email notification: "+label(row.delivery||"pending")));
    const tag=node("label","Enquiry status "),select=document.createElement("select");
    for(const val of states)opt(select,val,label(val));
    select.value=row.status;
    select.addEventListener("change",async()=>{
      const next=select.value;select.disabled=true;
      try{await api("/api/admin/enquiries/"+encodeURIComponent(row.id),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:next})});row.status=next;render();}
      catch(error){select.value=row.status;loading.textContent=error.message;}
      finally{select.disabled=false;}
    });
    tag.append(select);entry.append(tag);grid.append(entry);
   }
  }
  search.addEventListener("input",render);status.addEventListener("change",render);service.addEventListener("change",render);render();
 }catch(error){if(host.isConnected)loading.textContent=error.message;}
}
