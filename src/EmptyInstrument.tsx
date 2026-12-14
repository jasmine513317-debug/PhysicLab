/**
 * 空状态线性插画：坐标纸 + 一条未完成的抛体轨迹。
 * 与界面共用主题色（currentColor / --energy / --line），不引入外部图片。
 */
export function EmptyInstrument() {
  return <svg className="empty-instrument" viewBox="0 0 180 104" fill="none" aria-hidden="true" focusable="false">
    <path className="empty-instrument-frame" d="M14 88H166M28 88V16M28 88H166V16" />
    <path className="empty-instrument-grid" d="M28 70H166M28 52H166M28 34H166M56 16V88M84 16V88M112 16V88M140 16V88" />
    <path className="empty-instrument-trail" d="M40 78C58 78 64 30 88 30C112 30 116 62 144 62" />
    <path className="empty-instrument-drop" d="M88 30V88" />
    <circle className="empty-instrument-point" cx="88" cy="30" r="2.6" />
    <path className="empty-instrument-tick" d="M28 88h-4M28 70h-3M28 52h-3M28 34h-3M56 88v4M84 88v4M112 88v4M140 88v4" />
  </svg>
}
