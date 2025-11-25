// content.js - 修复版

// ================= 配置 =================
const CONFIG = {
  minSize: 150, // 过滤小图
  btnId: "pc-weibo-helper-btn"
};

// ================= 1. 界面 =================
function createFloatingButton() {
  if (document.getElementById(CONFIG.btnId)) return;

  const btn = document.createElement("div");
  btn.id = CONFIG.btnId;
  btn.innerHTML = "📥<br><span style='font-size:10px'>收图</span>";
  
  Object.assign(btn.style, {
    position: "fixed", bottom: "100px", right: "30px", width: "60px", height: "60px",
    backgroundColor: "#e6162d", color: "white", borderRadius: "50%", cursor: "pointer",
    zIndex: "999999", textAlign: "center", fontSize: "18px", paddingTop: "8px",
    boxSizing: "border-box", boxShadow: "0 4px 12px rgba(0,0,0,0.3)", fontWeight: "bold",
    transition: "transform 0.2s, background 0.2s", userSelect: "none"
  });

  btn.onmouseover = () => btn.style.transform = "scale(1.1)";
  btn.onmouseout = () => btn.style.transform = "scale(1)";
  btn.onclick = handleDownload;

  document.body.appendChild(btn);
}

// ================= 2. 核心逻辑 =================
function handleDownload() {
  const btn = document.getElementById(CONFIG.btnId);
  btn.innerText = "分析...";

  setTimeout(() => {
    const result = extractImagesPC();
    
    if (result.urls.length > 0) {
      btn.innerHTML = `✅<br><span style='font-size:10px'>${result.urls.length}张</span>`;
      
      // 发送给 background
      chrome.runtime.sendMessage({ 
        action: "download_images", 
        urls: result.urls, 
        text: result.text 
      });
    } else {
      btn.innerText = "0";
      alert("未检测到大图。\n请确保：\n1. 图片在正文区域\n2. 尺寸大于150px");
    }
    
    setTimeout(() => { 
      btn.innerHTML = "📥<br><span style='font-size:10px'>收图</span>"; 
    }, 2500);
  }, 100);
}

function extractImagesPC() {
  const urls = new Set();
  let text = "";

  // --- A. 获取文字：只取正文内容 (wbpro-feed-content) ---
  const contentNode = document.querySelector('.wbpro-feed-content');
  if (contentNode) {
    // 获取纯文本，不含HTML标签
    text = contentNode.innerText;
    // 简单预处理，具体清洗交给 background
    text = text.trim();
  } else {
    // 如果没找到正文节点（例如只有图片没有字），给个通用名
    text = "微博配图"; 
  }

  // --- B. 获取图片：只取信息流主区域 (wbpro-feed-main) ---
  // 这样可以避开顶部的 Banner 和 个人主页背景图
  let images = document.querySelectorAll('.wbpro-feed-main img, .wbpro-feed-detail img');
  
  // 如果没找到，尝试兜底 main 标签
  if (images.length === 0) {
    images = document.querySelectorAll('main img');
  }
  
  images.forEach(img => {
    let src = img.src;
    if (!src) return;

    // 1. 尺寸过滤
    if (img.naturalWidth < CONFIG.minSize || img.naturalHeight < CONFIG.minSize) return;
    
    // 2. 排除非新浪图片和 Base64
    if (src.startsWith('data:') || !src.includes('sinaimg.cn')) return;

    // 3. 高清链接转换
    src = src.split('?')[0];
    const regex = /\/(mw690|mw2000|orj360|thumb180|bmiddle|small|square|thumbnail)\//;
    
    let hdUrl = src;
    if (regex.test(src)) {
      hdUrl = src.replace(regex, '/large/');
    } else if (src.includes('/large/')) {
      hdUrl = src;
    } else {
      return; 
    }

    urls.add(hdUrl);
  });

  return {
    urls: Array.from(urls),
    text: text
  };
}

// ================= 3. 监听器 =================
const observer = new MutationObserver(() => {
  createFloatingButton();
});
observer.observe(document.body, { childList: true, subtree: true });
setTimeout(createFloatingButton, 1500);