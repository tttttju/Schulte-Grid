/**
 * 内置词库（可直接增删，保存后刷新页面生效）
 *
 * 结构说明：
 * - english 分类下的词条支持两种写法：
 *   - 新格式：{ word: "apple", zh: "苹果" }，用于「找相同词」与中英翻译寻找
 *   - 旧格式："apple"，仍完全兼容（仅用于「找相同词」）
 * - chinese 分类保持字符串数组，游戏会合并所有分类并自动去重。
 * - 新增分类只需加一个新的键值对，例如 english.food = [{ word: "cake", zh: "蛋糕" }]。
 * - 翻译模式下同一局会自动保证英文与中文释义各自唯一。
 * - 家长也可以在「设置 → 自定义词库」中追加词条（保存在本机浏览器）。
 */
window.SCHULTE_WORDS = {
  english: {
    common: [
      { word: "apple", zh: "苹果" },
      { word: "ball", zh: "球" },
      { word: "cat", zh: "猫" },
      { word: "dog", zh: "狗" },
      { word: "egg", zh: "蛋" },
      { word: "fish", zh: "鱼" },
      { word: "green", zh: "绿色" },
      { word: "hat", zh: "帽子" },
      { word: "ice", zh: "冰" },
      { word: "juice", zh: "果汁" },
      { word: "kite", zh: "风筝" },
      { word: "lion", zh: "狮子" },
      { word: "moon", zh: "月亮" },
      { word: "nest", zh: "鸟巢" },
      { word: "orange", zh: "橙子" },
      { word: "panda", zh: "熊猫" },
      { word: "queen", zh: "女王" },
      { word: "rain", zh: "雨" },
      { word: "star", zh: "星星" },
      { word: "tree", zh: "树" },
      { word: "umbrella", zh: "雨伞" },
      { word: "violin", zh: "小提琴" },
      { word: "whale", zh: "鲸鱼" },
      { word: "xylophone", zh: "木琴" },
      { word: "yoyo", zh: "悠悠球" },
      { word: "zebra", zh: "斑马" },
      { word: "sun", zh: "太阳" },
      { word: "book", zh: "书" },
      { word: "chair", zh: "椅子" },
      { word: "desk", zh: "书桌" },
      { word: "flower", zh: "花" },
      { word: "grass", zh: "草" },
      { word: "house", zh: "房子" },
      { word: "island", zh: "岛屿" },
      { word: "jelly", zh: "果冻" },
      { word: "key", zh: "钥匙" },
      { word: "leaf", zh: "叶子" },
      { word: "milk", zh: "牛奶" },
      { word: "night", zh: "夜晚" },
      { word: "ocean", zh: "海洋" },
      { word: "pig", zh: "猪" },
      { word: "quilt", zh: "被子" },
      { word: "river", zh: "河流" },
      { word: "snow", zh: "雪" },
      { word: "train", zh: "火车" },
      { word: "watch", zh: "手表" },
      { word: "box", zh: "盒子" },
      { word: "cloud", zh: "云" },
      { word: "car", zh: "汽车" }
    ]
  },
  chinese: {
    animals: ["猫", "狗", "鸟", "鱼", "兔", "马", "牛", "羊", "猴", "虎", "熊", "象", "鹿", "鸡", "鸭", "鹅", "猪", "狼", "狐", "鲸", "蝶", "蜂", "蛇", "龟", "豹"],
    colors: ["红", "橙", "黄", "绿", "青", "蓝", "紫", "粉", "白", "黑", "灰", "棕", "金", "银", "彩", "亮", "淡", "深", "暖", "冷", "翠", "墨", "霞", "碧", "朱"],
    traffic: ["车", "船", "飞", "桥", "路", "站", "灯", "停", "行", "转", "轮", "轨", "线", "票", "门", "航", "铁", "汽", "摩", "巴", "舱", "港", "机", "渡", "速"],
    daily: ["桌", "椅", "杯", "碗", "勺", "衣", "鞋", "帽", "包", "床", "门", "窗", "书", "笔", "纸", "钟", "灯", "伞", "锅", "盆", "牙", "镜", "桶", "箱", "钥"]
  }
};
