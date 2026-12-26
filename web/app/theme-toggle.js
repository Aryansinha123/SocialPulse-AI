"use client";
import { useEffect, useState } from "react";
export default function ThemeToggle() {
  const [dark,setDark]=useState(false);
  useEffect(()=>{setDark(document.documentElement.dataset.theme==="dark");},[]);
  function toggle(){
    const next=!dark;
    document.documentElement.dataset.theme=next?"dark":"light";
    try{localStorage.setItem("adintel.theme",next?"dark":"light");}catch{}
    setDark(next);
  }
  return <button className="theme-toggle" type="button" aria-label={dark?"Switch to light mode":"Switch to dark mode"} aria-pressed={dark} title={dark?"Light mode":"Dark mode"} onClick={toggle}>
    <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dark?<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/></>:<path d="M20.5 15.6A9 9 0 0 1 8.4 3.5 9 9 0 1 0 20.5 15.6Z"/>}
    </svg>
  </button>;
}
