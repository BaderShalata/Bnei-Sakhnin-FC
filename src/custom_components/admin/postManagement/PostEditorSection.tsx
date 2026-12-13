"use client";
import {useEffect,useState,type ReactNode} from "react";
export default function PostEditorSection({title,children,hasError=false,initialOpen=true}:{title:string;children:ReactNode;hasError?:boolean;initialOpen?:boolean}){
 const [open,setOpen]=useState(initialOpen);
 useEffect(()=>{if(hasError)setOpen(true);},[hasError]);
 return <details className="pa-editor-section" open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>{title}</summary><div className="space-y-4">{children}</div></details>;
}
