import {execFile} from "node:child_process";
import {promisify} from "node:util";
import path from "node:path";
import prisma from "@/custom_utils/prisma";
export const PLAYLIST_URL="https://www.youtube.com/playlist?list=PLaTBPxwtmDlo";
export type ImportVideo={videoId:string;title:string;youtubeUrl:string;thumbnailUrl:string|null;durationSeconds:number|null};
let cache:{expires:number;videos:ImportVideo[];scanned:number}|undefined;
let pending:Promise<{videos:ImportVideo[];scanned:number}>|undefined;
export function youtubeId(value:string|null){try{const u=new URL(value||"");if(u.hostname==="youtu.be")return u.pathname.slice(1).split('/')[0];if(!["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com"].includes(u.hostname))return null;return u.searchParams.get("v")||u.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1]||null;}catch{return null;}}
export async function fetchSakhninVideos(){
 if(cache&&cache.expires>Date.now())return cache;
 if(pending)return pending;
 pending=(async()=>{
  const root=path.join(process.cwd(),"scripts","youtube-import");
  const {stdout}=await promisify(execFile)("/usr/bin/python3.11",[path.join(root,"fetch_sakhnin_matches.py"),PLAYLIST_URL,"--output","-"],{timeout:90000,maxBuffer:4*1024*1024,env:{...process.env,PYTHONPATH:path.join(root,"vendor")}});
  const result=JSON.parse(stdout);
  if(!Array.isArray(result.videos)||!Number.isInteger(result.scannedVideos))throw new Error("Invalid playlist response");
  const videos:ImportVideo[]=result.videos.filter((v:ImportVideo)=>/^[\w-]{11}$/.test(v.videoId)&&typeof v.title==="string").map((v:ImportVideo)=>({...v,title:v.title.slice(0,255),durationSeconds:typeof v.durationSeconds==="number"?Math.max(0,Math.round(v.durationSeconds)):null}));
  cache={videos,scanned:result.scannedVideos,expires:Date.now()+600000};return cache;
 })();
 try{return await pending;}finally{pending=undefined;}
}
export async function existingVideoIds(){const rows=await prisma.matchHighlight.findMany({select:{youtubeUrl:true,slugKey:true}});return new Set(rows.flatMap(r=>[youtubeId(r.youtubeUrl),r.slugKey?.startsWith("youtube-")?r.slugKey.slice(8):null]).filter(Boolean));}
export async function importVideos(videos:ImportVideo[]){
 return prisma.$transaction(async tx=>{
  // Serialize this importer across workers; the deterministic slug is a second safeguard.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(76109421)`;
  const rows=await tx.matchHighlight.findMany({select:{youtubeUrl:true,slugKey:true}});
  const existing=new Set(rows.flatMap(r=>[youtubeId(r.youtubeUrl),r.slugKey?.startsWith("youtube-")?r.slugKey.slice(8):null]));
  let added=0;for(const video of videos){if(existing.has(video.videoId))continue;
   await tx.matchHighlight.create({data:{categoryId:"f05822eb-5be6-4651-9d1a-860e81ad06e1",slugKey:`youtube-${video.videoId}`,title:{ara:video.title,heb:video.title,eng:video.title},highlight:{},slug:{},visibility:"PRIVATE",isFeatured:false,videoSource:"YOUTUBE",youtubeUrl:`https://www.youtube.com/watch?v=${video.videoId}`,durationSeconds:video.durationSeconds}});
   existing.add(video.videoId);added++;
  }return {added,skipped:videos.length-added};
 },{timeout:20000});
}
