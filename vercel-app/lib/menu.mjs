// Account links remain usable without a client script.
export function menuContent(primary, site = "", home = false) {
  const host = primary ? "" : site;
  return `
      <summary id="account-menu-summary" aria-label="账户菜单" title="账户菜单">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="9" r="3"/><path d="M5.7 18.5a6.8 6.8 0 0 1 12.6 0"/>
        </svg>
      </summary>
      <div class="account-popover" id="account-menu-popover">
        <div class="popover-user-info"><span class="popover-user-name">${primary ? "黄毅 Dae · 个人空间" : "账户服务"}</span><span class="popover-user-email" role="status">${primary ? "登录后可收藏文章、管理个人资料" : "前往主站登录、注册或管理个人资料。"}</span></div>
        <a class="popover-link" href="${host}/sign-in">登录</a><a class="menu-primary" href="${host}/sign-up">注册账号</a>
        ${home ? '<label class="motion-setting" hidden><input id="reduce-motion" type="checkbox"> 减少动效</label>' : ""}
      </div>`;
}
