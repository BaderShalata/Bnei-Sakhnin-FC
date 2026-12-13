"use client";
import {useEffect,useImperativeHandle,useState,type ForwardedRef} from "react";
import type {FormRefModel} from "@nextjs-shared/shared";

/** Detail dialogs fetch data without registering a save form. */
export function useReadOnlyModalData<T>(ref:ForwardedRef<FormRefModel>,id:string|null|undefined,fetcher:(id?:string)=>Promise<T|null>){
 const [data,setData]=useState<T|null>(null);
 const [ready,setReady]=useState(false);
 const [error,setError]=useState(false);
 const [revision,setRevision]=useState(0);
 useImperativeHandle(ref,()=>({submitForm:async()=>{}}),[]);
 useEffect(()=>{
  let active=true;setReady(false);setError(false);setData(null);
  async function load(){
   if(!id)throw new Error("Missing detail ID");
   const result=await fetcher(id);
   if(!result)throw new Error("Details unavailable");
   if(active)setData(result);
  }
  load().catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setReady(true);});
  return()=>{active=false;};
 },[id,fetcher,revision]);
 return {data,ready,error,reload:()=>setRevision(v=>v+1)};
}
