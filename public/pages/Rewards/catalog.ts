import type { RewardID } from "./RewardArt"

export interface Reward {
  id: RewardID
  name: string
  category: string
  price: number
  description: string
  color: string
}

// Illustrative catalog only. No inventory, orders or balance mutations.
export const catalog: Reward[] = [
  { id: "cookie", name: "海盐巧克力曲奇", category: "零食饮品", price: 60, description: "独立小包装，一袋 6 枚", color: "#ffeedb" },
  { id: "book", name: "摄影构图入门", category: "图书文具", price: 180, description: "从取景到光影的图解手册，一本", color: "#e5efff" },
  { id: "stand", name: "折叠手机支架", category: "办公好物", price: 120, description: "角度可调，适合桌面拍摄和看样片", color: "#dff4e9" },
  { id: "coffee", name: "挂耳咖啡组合", category: "零食饮品", price: 90, description: "三种风味，独立包装共 5 包", color: "#fae7df" },
  { id: "notes", name: "灵感手账套装", category: "图书文具", price: 100, description: "A5 点阵笔记本和一支铅笔", color: "#f0e8ff" },
  { id: "mouse", name: "静音无线鼠标", category: "办公好物", price: 300, description: "轻巧便携，适合日常办公", color: "#e3f2fa" },
]
