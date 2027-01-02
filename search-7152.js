// Search only: approximate Portuguese matching never changes product identity.
export const searchKey=s=>String(s??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function distance(a,b,limit){
 if(Math.abs(a.length-b.length)>limit)return limit+1;
 let prev2=null,prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
  const row=[i];for(let j=1;j<=b.length;j++){
   let d=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d=Math.min(d,prev2[j-2]+1);
   row[j]=d;
  }prev2=prev;prev=row;
 }return prev[b.length]
}
const phonetic=s=>s.replace(/qu(?=[ei])/g,"k").replace(/c(?=[ei])/g,"s").replace(/c/g,"k").replace(/ss|ç|z/g,"s").replace(/ph/g,"f").replace(/ch/g,"x").replace(/h/g,"").replace(/(.)\1+/g,"$1");
function tokenMatch(q,w){
 if(w.includes(q))return true;
 if(q.length<4||/\d/.test(q)||/\d/.test(w))return false;
 const limit=q.length>=7?2:1;
 if(distance(q,w,limit)<=limit)return true;
 if(q.length>=5&&w.length>q.length&&distance(q,w.slice(0,q.length),limit)<=limit)return true;
 const a=phonetic(q),b=phonetic(w);return a.length>=3&&a===b;
}
export function matchesSearch(value,query){
 const text=searchKey(value),q=searchKey(query);if(!q)return true;if(text.includes(q))return true;
 if(!text)return false;const tokens=text.split(" "),wanted=q.split(" ");
 // Every meaningful token must match; avoid fuzzy matching short tokens or product sizes.
 return wanted.every(t=>tokens.some(w=>tokenMatch(t,w)));
}
