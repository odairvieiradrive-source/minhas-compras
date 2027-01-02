// Exact normalized identity only. Never use fuzzy search or ingredient substitution for deletion.
export const productIdentity=name=>String(name??"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function removeProductRows(rows,name){const key=productIdentity(name);return key?(rows||[]).filter(x=>productIdentity(x.name)!==key):rows||[]}
export function showProductDelete({name,fromList,canPurge,remove,purge,doc=document}){
 const d=doc.getElementById("productDeleteDialog"),title=doc.getElementById("productDeleteName"),only=doc.getElementById("productDeleteOnly"),all=doc.getElementById("productDeleteAll"),confirm=doc.getElementById("productDeleteConfirm"),cancel=doc.getElementById("productDeleteCancel"),note=doc.getElementById("productDeleteNote"),intro=doc.getElementById("productDeleteIntro");
 title.textContent=name;only.hidden=!fromList;only.disabled=false;all.hidden=false;all.disabled=!canPurge;confirm.hidden=true;confirm.disabled=false;cancel.disabled=false;
 intro.textContent=fromList?"Escolha o que deseja excluir.":"Excluir este produto de todo o aplicativo.";
 note.textContent=canPurge?"":"Exclusão definitiva indisponível. Conecte-se e atualize o aplicativo.";
 only.onclick=()=>{if(remove?.())d.close()};
 all.onclick=()=>{only.hidden=true;all.hidden=true;confirm.hidden=false;intro.textContent="Excluir definitivamente de todas as listas, do histórico de compras e da despensa da família? Não é possível desfazer.";note.textContent="Cupons fiscais e receitas salvas serão preservados."};
 cancel.onclick=()=>d.close();
 confirm.onclick=async()=>{confirm.disabled=true;cancel.disabled=true;note.textContent="Excluindo e sincronizando…";try{await purge();d.close()}catch(err){note.textContent=err.message||"Não foi possível excluir. Tente novamente.";confirm.disabled=false;cancel.disabled=false}};
 d.showModal();
}
