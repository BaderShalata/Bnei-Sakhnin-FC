"use client";
import {useEffect,useState} from "react";
import {heroText,homeSliderWords} from "@/custom_utils/homeSliderAdmin";
import "./homeSlider.css";
export default function HeroDesignPreview({image,title,label,linked,lng,mobile=false}:{image:string;title:unknown;label:unknown;linked:boolean;lng:string;mobile?:boolean}){
 const w=homeSliderWords(lng),[failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[image]);
 return <div className={`hs-preview ${mobile?"hs-mobile":""}`} dir={lng==="eng"?"ltr":"rtl"}>
 {image&&!failed?<img className="hs-background" src={image} alt="" onError={()=>setFailed(true)}/>:<span className="hs-no-image">{w.imageMissing}</span>}
 <div className="hs-shade"/><div className="hs-copy"><span className="hs-eyebrow">{w.eyebrow}</span><div className="hs-headline">{w.headline.split("\n").map((line,i)=><span key={line} className={i?"hs-outline":""}>{line}</span>)}</div><p>{heroText(title,lng)}</p><div className="hs-buttons"><span>{linked?(heroText(label,lng)||w.read):w.matches} ↖</span><span>{w.about} ↖</span></div></div><span className="hs-brand" dir="ltr">SAKHNIN. TOGETHER.</span>
 </div>;
}
