import React, { useEffect, useRef } from "react"
import type { Idea, Member } from "./model"

const paths = {
  arrow: "M5 12h14m-6-6 6 6-6 6",
  back: "M19 12H5m6-6-6 6 6 6",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  video: "M4 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM16 10l6-4v12l-6-4",
  edit: "m14 5 5 5m-6-4 3-3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1 1-6Z",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5",
  vote: "M7 10v11H3V10zm0 0 4-5V2a3 3 0 0 1 3 3v4h5a2 2 0 0 1 2 2l-2 8a3 3 0 0 1-3 2H7",
  comment: "M20.8 12a8.8 8.8 0 0 1-9 8.6 10 10 0 0 1-4.1-.9L3 21l1.2-4.7A8.8 8.8 0 0 1 3 12a9 9 0 0 1 18 0Z",
  award: "M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2v1a6 6 0 0 0 6 6m10-7h4v1a6 6 0 0 1-6 6m-4 2v6m-5 1h10",
  down: "m6 9 6 6 6-6",
  close: "m6 6 12 12M6 18 18 6",
  check: "m4 12 5 5L20 6",
  spark: "M10 3c1 6 2 7 8 8-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-8Zm9-2v5m-2.5-2.5h5m-3 12.5v5m-2.5-2.5h5",
  link: "M10 13.5a4 4 0 0 0 6 0l4-4a4.2 4.2 0 0 0-6-6l-2 2m2 5a4 4 0 0 0-6 0l-4 4a4.2 4.2 0 0 0 6 6l2-2",
  compass: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16.2 7.8l-2.7 5.7-5.7 2.7 2.7-5.7Z",
}
export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  )
}

export function Logo() {
  return (
    <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden>
      <rect width="36" height="36" rx="11" fill="#5345e7" />
      <path d="M16 5Q17.5 16 28 18 17.5 20 16 31 14 20 4.5 18 14 16 16 5" fill="#fff" />
      <path d="M26 4Q26 9 31 9.5 26 10 26 15 25.5 10 21 9.5 25.5 9 26 4" fill="#ffd974" />
    </svg>
  )
}

export function Plane() {
  return (
    <svg className="plane" viewBox="0 0 370 204" fill="none" aria-hidden>
      <defs>
        <linearGradient id="wing" x2="0.84" y2="0.7">
          <stop stopColor="#a298ff" />
          <stop offset="1" stopColor="#564aea" />
        </linearGradient>
        <linearGradient id="fold" x2="0.4" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#c5caff" />
        </linearGradient>
      </defs>
      <ellipse cx="231" cy="106" rx="111" ry="113" fill="#ffffff" opacity=".27" />
      <circle cx="231" cy="106" r="87" stroke="white" opacity=".7" />
      <path d="M4 199C106 193 141 134 107 124S72 202 175 121" stroke="#8478ee" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" />
      <path d="M130 94 310 33l-69 133-50-38-22 16-2-33Z" fill="#a29ae9" opacity=".32" transform="translate(0 6)" />
      <path d="m120 86 190-57-79 129-40-42-21 27-4-36Z" fill="url(#fold)" />
      <path d="m166 107 144-78-122 91-18 23Z" fill="#3c31be" />
      <path d="m180 114-10 29 30-22Z" fill="#9487f2" />
      <path d="M180 114 310 29l-64 132Z" fill="url(#wing)" />
      <path d="m166 107 144-78-133 87" stroke="#fff" strokeWidth="1.4" />
      <path d="M134 27q1 18 17 20-16 2-17 20-2-18-18-20 16-2 18-20M310 113q1 14 14 16-13 1-14 16-2-15-14-16 12-2 14-16" fill="#ffb332" />
      <path d="M78 77q1 11 11 12-10 1-11 12-1-11-11-12 10-1 11-12M292 160q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9" fill="#8780ea" />
      <circle cx="328" cy="71" r="4" fill="#a494ff" />
      <circle cx="194" cy="39" r="3" fill="white" />
    </svg>
  )
}

export const roles: Record<Member, string> = { 陈晨: "投稿人", 苏晴: "同事", 周末: "同事", 林晓: "评审" }
export function Avatar({ name }: { name: Member }) {
  return (
    <span aria-hidden className="avatar" data-name={name}>
      {name[0]}
    </span>
  )
}
export function Byline({ item }: { item: Idea }) {
  return (
    <div className="row meta">
      <Avatar name={item.author} />
      <b>{item.author}</b>
      <span>{item.when}</span>
      <span className={"status " + item.status}>{{ open: "待评审", planned: "计划中", declined: "未采纳" }[item.status]}</span>
    </div>
  )
}

export function Dialog({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <div className="row between">
        <h2>{title}</h2>
        <button aria-label="关闭" onClick={close} className="close">
          <Icon name="close" size={21} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
