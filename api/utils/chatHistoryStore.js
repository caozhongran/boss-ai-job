const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../../data');
const FILE_PATH = path.join(DATA_DIR, 'chat_history.json');

// 确保data目录存在
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

// 加载全部历史
function loadHistory() {
  if (!fs.existsSync(FILE_PATH)) return {};
  try {
    const raw = fs.readFileSync(FILE_PATH, 'utf-8');
    return JSON.parse(raw) || {};
  } catch (e) {
    return {};
  }
}

// 保存全部历史
function saveHistory(historyMap) {
  fs.writeFileSync(FILE_PATH, JSON.stringify(historyMap, null, 2), 'utf-8');
}

// 获取某个jobKey的历史
function getHistory(jobKey) {
  const all = loadHistory();
  return all[jobKey] || [];
}

// 追加一条历史
function appendHistory(jobKey, message) {
  const all = loadHistory();
  if (!all[jobKey]) all[jobKey] = [];
  all[jobKey].push(message);
  // 只保留最近20条
  if (all[jobKey].length > 20) {
    all[jobKey] = all[jobKey].slice(-20);
  }
  saveHistory(all);
}

module.exports = {
  loadHistory,
  saveHistory,
  getHistory,
  appendHistory
}; 