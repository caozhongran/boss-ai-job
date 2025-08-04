const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../../data');
const FILE_PATH = path.join(DATA_DIR, 'profile.json');

// 默认个人信息
const defaultProfile = {
  name: "曹中冉",
  skills: ["ts",'js','css','html','webpack', "Vue", "Node.js", "React", "微信小程序","linux","docker","k8s",'nginx'],
  experience: "6年前端开发经验，有微信小程序开发经验、行业不限,目前在职状态，正在看新机会",
  expectSalary: "- 薪资面议（回答您发布的我可以接受，具体薪资面议），- 非要追问的话 回答：最低底线是15k 具体等面试通过详谈（尽量不说底线）； - 我目前的薪资是14k（不问不说）",
  location: "北京或者天津或者苏州",
  other: "学历是统招本科（问了再说不问不要提），希望是自研岗位，团队氛围好，研发团队人数20人以上，公司规模100人以上，如果遇到薪资结构好工资高的外包公司可以适当放宽条件"
};

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

function getProfile() {
  if (!fs.existsSync(FILE_PATH)) {
    fs.writeFileSync(FILE_PATH, JSON.stringify(defaultProfile, null, 2), 'utf-8');
    return defaultProfile;
  }
  try {
    const raw = fs.readFileSync(FILE_PATH, 'utf-8');
    return JSON.parse(raw) || defaultProfile;
  } catch (e) {
    return defaultProfile;
  }
}

function saveProfile(profile) {
  fs.writeFileSync(FILE_PATH, JSON.stringify(profile, null, 2), 'utf-8');
}

module.exports = {
  getProfile,
  saveProfile
}; 