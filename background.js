// background.js - 最终修复版 (白名单过滤模式)

function sanitizeFolderName(text) {
  if (!text || typeof text !== 'string') return "Weibo_Download";
  
  // ============================================================
  // 【核心修复】：白名单模式
  // 1. [^\u4e00-\u9fa5a-zA-Z0-9] 意味着：
  //    除了 "汉字"、"英文字母"、"数字" 以外，其他所有东西（包括表情、标点、空格、不可见字符）
  //    全部替换成下划线 "_"
  // ============================================================
  let clean = text.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, "_");
  
  // 2. 把连续的下划线合并成一个 (比如 "哈哈__嘻嘻" -> "哈哈_嘻嘻")
  clean = clean.replace(/_+/g, "_");
  
  // 3. 去除开头和结尾的下划线
  clean = clean.replace(/^_+|_+$/g, "");

  // 4. 如果清洗完是空的（比如原文全是表情），给个时间戳
  if (clean.length === 0) return "Weibo_IMG_" + Date.now();
  
  // 5. 限制长度 60
  if (clean.length > 60) clean = clean.substring(0, 60);
  
  return clean;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "download_images" && request.urls) {
    
    const urls = request.urls;
    const folderName = sanitizeFolderName(request.text); // 使用新的清洗函数
    
    let index = 0;
    function downloadNext() {
      if (index >= urls.length) return;

      const url = urls[index];
      const fileIndex = index + 1;
      
      let ext = ".jpg";
      if (url.includes(".gif")) ext = ".gif";
      if (url.includes(".png")) ext = ".png";
      
      const filename = `${folderName}/${fileIndex}${ext}`;

      fetch(url, { method: 'GET', mode: 'cors', cache: 'default' })
      .then(response => {
        if (!response.ok) throw new Error('Network error');
        return response.blob();
      })
      .then(blob => {
        const reader = new FileReader();
        reader.onload = function() {
          chrome.downloads.download({
            url: this.result,
            filename: filename,
            conflictAction: "uniquify",
            saveAs: false
          }, (downloadId) => {
            if (chrome.runtime.lastError) {
              // 如果这里还报错，那就是见鬼了，通常不会了
              console.error("下载失败:", filename, chrome.runtime.lastError);
            }
            index++;
            setTimeout(downloadNext, 200); 
          });
        };
        reader.readAsDataURL(blob);
      })
      .catch(err => {
        console.error("Fetch错误:", err);
        index++;
        downloadNext();
      });
    }

    downloadNext();
  }
});