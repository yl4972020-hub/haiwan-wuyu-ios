const sharp=require('sharp');
const fs=require('fs');
const names=[["sardine","seaBream","mullet","crabfish","anchovy","horseMackerel","yellowCroaker","hairtail","halfbeak","goby"],["clownfish","grouper","parrotfish","coralTrout","butterflyfish","angelfish","blueTang","lionfish","wrasse","triggerfish"],["blackRockfish","needlefish","morayEel","sweetlips","barramundi","mangroveJack","mudskipper","milkfish","tilapia","seaCatfish"],["congerEel","snakehead","seahorse","pipefish","flounder","sole","turbot","gurnard","monkfish","skate"],["gulperEel","anglerfish","viperfish","fangtooth","barreleye","blackDragonfish","oarfish","grenadier","lanternfish","opah"],["sablefish","toothfish","cod","haddock","pollock","arcticChar","capelin","herring","mackerel","salmon"],["lingcod","wolffish","lumpfish","rockSole","pacificHake","mahiMahi","wahoo","sailfish","barracuda","bonito"],["tuna","albacore","skipjack","dogtoothTuna","rainbowRunner","cobia","giantTrevally","marlin","bluefin","yellowfin"],["cookiecutterShark","sleeperShark","blueShark","oceanicWhitetip","greenlandShark","salmonShark","sixgillShark","whaleShark","mantaRay","sawfish"],["sturgeon","paddlefish","arapaima","coelacanth","icefish","antarcticSilverfish","zander","swordfish","sunfish","halibut"]];
fs.mkdirSync('test/fish',{recursive:true});
const tiles=[];
async function pack(index){
 const {data,info}=await sharp('atlas/'+index+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width:w,height:h}=info;
 const alpha=(x,y)=>data[(y*w+x)*4+3];
 function gap(center,radius,measure){
  let best=center,score=Infinity;
  for(let p=Math.floor(center-radius);p<=center+radius;p++){
   const cost=measure(p)+Math.abs(p-center)*.025;
   if(cost<score){score=cost;best=p;}
  }
  return Math.round(best);
 }
 const split=gap(w/2,w*.09,x=>{
  let count=0;
  for(let y=0;y<h;y++)if(alpha(x,y)>70)count++;
  return count;
 });
 console.log("ATLAS",index,w,h,split,alpha(0,0));
 for(let c=0;c<2;c++){
  const x0=c?split:0,x1=c?w:split;
  const cuts=[0];
  for(let row=1;row<5;row++){
   cuts.push(gap(h*row/5,h*.083,y=>{
    let count=0;
    for(let x=x0;x<x1;x++)if(alpha(x,y)>60)count++;
    return count;
   }));
  }
  cuts.push(h);
  for(let row=0;row<5;row++){
   const key=names[index][row*2+c];
   // Discard detached slivers that belong to the adjoining row.
   const queue=new Int32Array((x1-x0)*(cuts[row+1]-cuts[row]));
   const labels=new Int32Array(w*h);
   let label=0,largest=0,main=0;
   for(let y=cuts[row];y<cuts[row+1];y++){
    for(let x=x0;x<x1;x++){
     const first=y*w+x;
     if(labels[first]||alpha(x,y)<64)continue;
     labels[first]=++label;
     queue[0]=first;
     let size=1;
     for(let n=0;n<size;n++){
      const pos=queue[n];
      for(const next of [pos-1,pos+1,pos-w,pos+w]){
       if(next<cuts[row]*w||next>=cuts[row+1]*w||next%w<x0||next%w>=x1)continue;
       if(labels[next]||data[next*4+3]<64)continue;
       labels[next]=label;
       queue[size++]=next;
      }
     }
     if(size>largest){largest=size;main=label;}
    }
   }
   for(let y=cuts[row];y<cuts[row+1];y++){
    for(let x=x0;x<x1;x++){
     const pos=y*w+x;
     if(labels[pos]&&labels[pos]!==main)data[pos*4+3]=0;
    }
   }
   let left=x1,right=x0,top=h,bottom=0;
   for(let y=cuts[row];y<cuts[row+1];y++){
    for(let x=x0;x<x1;x++){
     if(alpha(x,y)<90)continue;
     left=Math.min(x,left);right=Math.max(x,right);
     top=Math.min(y,top);bottom=Math.max(y,bottom);
    }
   }
   if(right<=left||bottom<=top){console.log("EMPTY",key);continue;}
   left=Math.max(x0,left-3);top=Math.max(cuts[row],top-3);
   right=Math.min(x1,right+4);bottom=Math.min(cuts[row+1],bottom+4);
   const fish=sharp(data,{raw:{width:w,height:h,channels:4}}).extract({left,top,width:right-left,height:bottom-top});
   const file='test/fish/'+key+'.webp';
   await fish.webp({quality:92,alphaQuality:98}).toFile(file);
   const thumb=await sharp(file).resize(152,70,{fit:'contain',background:'#264359'}).png().toBuffer();
   tiles.push({input:thumb,left:(index%5)*320+c*160,top:Math.floor(index/5)*400+row*80});
  }
 }
}
(async()=>{
 for(let i=0;i<10;i++)await pack(i);
 const jpg=await sharp({create:{width:1600,height:800,channels:3,background:'#152837'}}).composite(tiles).jpeg({quality:84}).toBuffer();
 for(const part of jpg.toString('base64').match(/.{1,1100}/g))console.log('SHEET'+part);
 console.log('TOTAL',tiles.length);
})().catch(e=>{console.error(e);process.exitCode=1});
