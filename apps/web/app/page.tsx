"use client";
import {useRef,useState,useEffect} from "react";
import {ArrowUpRight,ArrowDown,Layers3,Volume2,VolumeX,Pause,Play,Orbit,Grid3X3,Waves,SlidersHorizontal} from "lucide-react";
import {gsap} from "gsap";
import {createSound} from "@/features/home/sound";
import s from "./home.module.css";

const properties=["คอนโด อโศก · 35 ตร.ม.","บ้านเดี่ยว บางนา · 60 ตร.ว.","ทาวน์โฮม รังสิต · 24 ตร.ว."];
export default function Home(){
const root=useRef<HTMLElement>(null);
const sound=useRef<ReturnType<typeof createSound>|null>(null);
const settings=useRef({mode:1,warp:55,paused:false});
const [mode,select]=useState(1),[paused,pause]=useState(false),[playing,play]=useState(false),[error,fail]=useState(false),[controls,toggle]=useState(false);
const [queue,save]=useState<string[]>([]);
useEffect(()=>{
const media=matchMedia("(prefers-reduced-motion: reduce)");
function sync(){settings.current.paused=media.matches;pause(media.matches)}
sync();media.addEventListener("change",sync);
const intro=media.matches?null:gsap.fromTo(root.current!.querySelectorAll("h1 span"),{y:25,opacity:.3},{y:0,opacity:1,duration:.85,stagger:.12,ease:"power3.out"});
let disposed=false,stop:(()=>void)|undefined;
import("@/features/home/visual").then(({mount})=>{
if(!disposed)stop=mount(root.current!,settings.current,()=>sound.current?.read());
}).catch(()=>{if(root.current)root.current.querySelector("canvas")!.hidden=true});
return ()=>{disposed=true;stop?.();intro?.kill();media.removeEventListener("change",sync);sound.current?.close();sound.current=null};
},[]);
async function audio(){
if(sound.current){sound.current.close();sound.current=null;play(false);return}
try{const source=createSound();sound.current=source;await source.start();play(sound.current===source);fail(false)}
catch{sound.current?.close();sound.current=null;fail(true)}
}
return <main className={s.home} ref={root}>
<section className={s.hero}>
<header><a className={s.brand} href="/"><Layers3/>100Web</a>
<nav><a href="#how">วิธีใช้งาน</a><a href="#demo">ทดลองโพสต์</a><a href="#faq">คำถามที่พบบ่อย</a></nav>
<a href="/login">เข้าสู่ระบบ</a><a className={s.outline} href="/register">สมัครสมาชิก <ArrowUpRight/></a></header>
<div className={s.scene} aria-hidden><canvas/><i/><i/></div>
<div className={s.copy}>
<small><em/> REAL ESTATE AUTOMATION</small>
<h1><span>ลงประกาศ</span><span>อสังหาฯ</span><span>ในที่เดียว</span></h1>
<p>จัดการข้อมูลทรัพย์ ตั้งเวลาโพสต์ และติดตามผล<br/>ทุกประกาศได้จากแดชบอร์ดเดียว</p>
<div className={s.actions}><a href="/register">เริ่มใช้งาน <ArrowUpRight/></a><a href="#demo"><Play/> ลองดูเดโม</a></div>
</div>
<footer>
<button onClick={audio} aria-pressed={playing}>{playing?<Volume2/>:<VolumeX/>}{error?"ลองอีกครั้ง":playing?"ปิดเสียง":"เปิดเสียง"}<span className={s.meter} aria-hidden>{Array.from({length:20},(_,i)=><i key={i}/>)}</span></button>
<a href="#how"><ArrowDown/> เลื่อนเพื่อสำรวจ</a>
<div className={s.tools}>
<small>0{mode+1} / 03</small>
{[Waves,Orbit,Grid3X3].map((Icon,i)=>{const name=["Liquid chrome","Particle vortex","Distorted wireframe"][i];return <button key={name} title={name} aria-label={name} aria-pressed={mode===i} onClick={()=>{settings.current.mode=i;select(i)}}><Icon/></button>})}
<button aria-label="ปรับความบิดของภาพ" aria-expanded={controls} onClick={()=>toggle(!controls)}><SlidersHorizontal/></button>
<button aria-label={paused?"เล่นภาพเคลื่อนไหว":"หยุดภาพเคลื่อนไหว"} onClick={()=>{settings.current.paused=!paused;pause(!paused)}}>{paused?<Play/>:<Pause/>}</button>
{controls&&<label>ความบิดของภาพ<input type="range" defaultValue={settings.current.warp} onChange={e=>settings.current.warp=Number(e.target.value)}/></label>}
</div></footer>
</section>
<section id="how" className={s.block}>
<small>01 / WORKFLOW</small><h2>จากข้อมูลทรัพย์ถึงคิวโพสต์</h2>
<div className={s.steps}>{["เพิ่มข้อมูลทรัพย์","กำหนดเวลา","ติดตามผล"].map((title,i)=><article key={title}><small>0{i+1} ↗</small><h3>{title}</h3>{["กรอกราคา ทำเล และรายละเอียด หรือเลือกนำเข้ารายการทรัพย์","เลือกทรัพย์และเว็บไซต์ปลายทาง แล้วตั้งเวลาสำหรับแต่ละประกาศ","ตรวจสอบงานในคิว ดูประวัติการเผยแพร่ และค้นหาประกาศที่ต้องแก้ไข"][i]}</article>)}</div>
</section>
<section id="demo" className={s.block}><small>02 / DEMO WEBSITE</small><h2>ลองจัดคิวประกาศ</h2>
<p>จำลองในหน้านี้เท่านั้น ไม่มีการโพสต์จริง ข้อมูลจะหายเมื่อโหลดหน้าใหม่</p>
<form onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);save([...new Set([...queue,data.get("time")+" · "+data.get("property")])].sort())}}>
<label>เลือกทรัพย์<select name="property">{properties.map(p=><option key={p}>{p}</option>)}</select></label>
<label>เวลาพรุ่งนี้<input required name="time" type="time" defaultValue="09:00"/></label>
<button>เพิ่มเข้าคิว +</button></form>
<div aria-live="polite">คิวพรุ่งนี้ ({queue.length}){queue.map(item=><div className={s.row} key={item}>{item}<button onClick={()=>save(queue.filter(p=>p!==item))}>นำออก</button></div>)}</div>
</section>
<section id="faq" className={s.block}><small>03 / FAQ</small><h2>คำถามที่พบบ่อย</h2>
<details><summary>โพสต์ไปเว็บไซต์จริงได้หรือยัง?</summary>เวอร์ชันนี้ใช้ Demo Website เพื่อจำลองการเผยแพร่เท่านั้น</details>
<details><summary>เริ่มจัดการทรัพย์ของตัวเองอย่างไร?</summary><a href="/register">สมัครสมาชิก ↗</a> แล้วเข้าเมนูทรัพย์เพื่อเพิ่มรายการแรก</details>
</section></main>
}
