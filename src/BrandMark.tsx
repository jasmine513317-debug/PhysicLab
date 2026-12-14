/**
 * PhysicLab 品牌标记：单色「轨道 + 测量刻度」几何符号。
 * 不使用图片，颜色继承 currentColor，便于在页头、启动页与 favicon 复用同一造型。
 */
export function BrandMark({ size = 22, className }: { size?: number; className?: string }) {
  return <svg
    className={className}
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    focusable="false"
  >
    <circle cx="16" cy="16" r="12.25" stroke="currentColor" strokeWidth="1.35" />
    <ellipse cx="16" cy="16" rx="12.25" ry="4.9" transform="rotate(-32 16 16)" stroke="currentColor" strokeWidth="1.35" />
    <path d="M16 1.5v3M16 27.5v3M1.5 16h3M27.5 16h3" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
    <circle cx="16" cy="16" r="2.05" fill="currentColor" />
    <circle cx="7.83" cy="24.17" r="1.5" fill="currentColor" />
  </svg>
}
