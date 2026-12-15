#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { classifyProductLevels } = require('/Users/Neo/Desktop/du-an-ai/vietadspy-app/lib/classifier.js');

const SRC = '/Users/Neo/Desktop/du-an-ai/shopee-fb-ads/merged-shopee-fb-ads-VN-2026-12-14.json';
const RESOLVED_SRC = '/Users/Neo/Desktop/du-an-ai/shopee-fb-ads/resolved-urls.json';
const OUT_DIR = path.resolve(__dirname, '..', 'data');
const OUT_FILE = path.join(OUT_DIR, 'shopee-ads.json');

// Granular Shopee consumer product taxonomy (NFKC normalized, word-boundary matched)
const SHOPEE_PRODUCT_RULES = [
  // Mỹ phẩm & Chăm sóc cá nhân
  ['Mỹ Phẩm & Làm Đẹp', 'Son Môi, Phấn & Trang Điểm', ['son môi', 'son kem', 'son lì', 'son dưỡng', 'phấn phủ', 'phấn nước', 'cushion', 'mascara', 'kẻ mắt', 'che khuyết điểm', 'má hồng', 'makeup', 'trang điểm', 'tẩy trang', 'bông tẩy trang'], 3],
  ['Mỹ Phẩm & Làm Đẹp', 'Serum, Kem Dưỡng & Chống Nắng', ['kem chống nắng', 'chống nắng', 'serum', 'sữa rửa mặt', 'toner', 'kem dưỡng', 'mặt nạ', 'trị mụn', 'trị nám', 'tàn nhang', 'retinol', 'niacinamide', 'b5', 'tế bào chết', 'skincare', 'collagen'], 3],
  ['Mỹ Phẩm & Làm Đẹp', 'Dầu Gội, Dưỡng Tóc & Sữa Tắm', ['dầu gội', 'dầu xả', 'ủ tóc', 'kích mọc tóc', 'rụng tóc', 'sữa tắm', 'tẩy da chết body', 'dưỡng thể', 'lotion', 'kem body', 'dung dịch vệ sinh'], 3],
  ['Mỹ Phẩm & Làm Đẹp', 'Nước Hoa, Tinh Dầu & Khử Mùi', ['nước hoa', 'tinh dầu', 'xịt thơm', 'body mist', 'lăn khử mùi', 'khử mùi cơ thể', 'hôi nách', 'hôi chân'], 3],
  ['Mỹ Phẩm & Làm Đẹp', 'Kem Đánh Răng & Chăm Sóc Răng Miệng', ['kem đánh răng', 'bàn chải điện', 'bàn chải', 'tăm nước', 'nước súc miệng', 'trắng răng', 'hôi miệng', 'răng miệng'], 3],

  // Thời trang & Phụ kiện
  ['Thời Trang & Phụ Kiện', 'Áo Khoác, Áo Thun & Áo Sơ Mi', ['áo khoác', 'áo phao', 'áo gió', 'áo len', 'áo nỉ', 'hoodie', 'áo thun', 'áo phông', 'áo sơ mi', 'áo kiểu', 'áo croptop', 'áo giữ nhiệt', 'cardigan', 'blazer', 'vest'], 2],
  ['Thời Trang & Phụ Kiện', 'Váy Đầm, Chân Váy & Áo Dài', ['váy', 'đầm', 'chân váy', 'áo dài', 'set dạ', 'đầm thiết kế', 'váy bầu', 'jumpsuit'], 2],
  ['Thời Trang & Phụ Kiện', 'Quần Jean, Quần Âu & Đồ Bộ', ['quần jean', 'quần bò', 'quần âu', 'quần tây', 'quần suông', 'quần short', 'quần đùi', 'quần jogger', 'đồ bộ', 'pijama', 'đồ mặc nhà'], 2],
  ['Thời Trang & Phụ Kiện', 'Đồ Lót, Áo Ngực & Tất Vớ', ['đồ lót', 'áo ngực', 'áo lót', 'quần lót', 'bra', 'nội y', 'tất nam', 'tất nữ', 'vớ', 'quần tất'], 3],
  ['Thời Trang & Phụ Kiện', 'Giày Thể Thao, Sandal & Dép', ['giày thể thao', 'sneaker', 'giày da', 'giày tây', 'giày cao gót', 'sandal', 'dép', 'sục', 'boot', 'bốt'], 3],
  ['Thời Trang & Phụ Kiện', 'Túi Xách, Ví Da & Balo', ['túi xách', 'túi đeo chéo', 'túi tote', 'balo', 'ví da', 'ví nam', 'ví nữ', 'vali', 'thắt lưng', 'dây nịt'], 3],
  ['Thời Trang & Phụ Kiện', 'Đồng Hồ, Trang Sức & Mắt Kính', ['đồng hồ', 'nhẫn', 'dây chuyền', 'vòng tay', 'lắc tay', 'bông tai', 'khuyên tai', 'mắt kính', 'kính râm', 'kính cận', 'trâm cài', 'bạc 925'], 3],

  // Nhà cửa, Bếp & Gia dụng
  ['Nhà Cửa & Gia Dụng', 'Bình Giữ Nhiệt, Bát Đĩa & Ly Cốc', ['bình giữ nhiệt', 'ly giữ nhiệt', 'bát đĩa', 'chén đĩa', 'ấm chén', 'gốm sứ', 'cốc thủy tinh', 'hộp cơm', 'bình nước'], 3],
  ['Nhà Cửa & Gia Dụng', 'Nồi Chiên, Máy Xay & Thiết Bị Bếp', ['nồi chiên', 'nồi cơm', 'nồi lẩu', 'nồi inox', 'chảo chống dính', 'máy xay', 'máy ép', 'ấm siêu tốc', 'bếp từ', 'bếp điện', 'lò vi sóng'], 3],
  ['Nhà Cửa & Gia Dụng', 'Giấy Ăn, Nước Giặt Xả & Tẩy Rửa', ['giấy ăn', 'khăn giấy', 'giấy vệ sinh', 'nước giặt', 'nước xả', 'viên giặt', 'nước rửa chén', 'tẩy lồng giặt', 'tẩy rửa', 'lau sàn', 'xịt phòng', 'thơm phòng'], 3],
  ['Nhà Cửa & Gia Dụng', 'Chăn Ga Gối Nệm & Rèm Cửa', ['chăn ga', 'ga giường', 'drap', 'vỏ gối', 'gối ôm', 'gối công thái học', 'ruột gối', 'nệm', 'đệm', 'chiếu điều hòa', 'rèm cửa', 'mùng ngủ'], 3],
  ['Nhà Cửa & Gia Dụng', 'Kệ Tủ, Hộp Đựng & Đồ Nội Thất', ['kệ để đồ', 'kệ bếp', 'kệ sách', 'tủ quần áo', 'tủ nhựa', 'hộp đựng', 'giỏ đựng', 'móc treo', 'bàn làm việc', 'ghế công thái học', 'sofa', 'giường'], 2],
  ['Nhà Cửa & Gia Dụng', 'Máy Hút Bụi, Bàn Ủi & Gia Dụng Điện', ['máy hút bụi', 'robot hút bụi', 'bàn ủi', 'bàn là', 'máy sấy tóc', 'máy lọc không khí', 'quạt tích điện', 'máy sưởi', 'đèn sưởi', 'cây lau nhà'], 3],

  // Thực phẩm & Đồ uống
  ['Thực Phẩm & Đồ Uống', 'Cà Phê, Trà Sữa & Matcha', ['cà phê', 'cafe', 'coffee', 'trà sữa', 'trà thảo mộc', 'trà hoa', 'trà xanh', 'trà olong', 'matcha', 'cacao'], 3],
  ['Thực Phẩm & Đồ Uống', 'Yến Sào, Đông Trùng & Quà Biếu Sức Khỏe', ['yến sào', 'tổ yến', 'yến chưng', 'đông trùng hạ thảo', 'nhân sâm', 'hồng sâm', 'mật ong', 'tinh bột nghệ'], 3],
  ['Thực Phẩm & Đồ Uống', 'Bánh Kẹo, Hạt Dinh Dưỡng & Đồ Ăn Vặt', ['ăn vặt', 'khô gà', 'khô bò', 'cơm cháy', 'bánh tráng', 'hạt điều', 'hạt macca', 'hạt óc chó', 'granola', 'ngũ cốc', 'bánh kẹo', 'socola', 'mứt tết'], 3],
  ['Thực Phẩm & Đồ Uống', 'Gia Vị, Nước Mắm & Thực Phẩm Khô', ['nước mắm', 'hạt nêm', 'tương ớt', 'gia vị', 'miến', 'bún khô', 'phở khô', 'mì gói', 'lạp xưởng', 'gạo st25', 'đặc sản'], 2],

  // Mẹ & Bé
  ['Mẹ & Bé', 'Sữa Bột, Bỉm Tã & Đồ Ăn Dặm', ['bỉm', 'tã dán', 'tã quần', 'sữa bột', 'sữa non', 'ăn dặm', 'bình sữa', 'máy hâm sữa', 'máy hút sữa', 'men vi sinh', 'd3k2', 'dha cho bé'], 3],
  ['Mẹ & Bé', 'Thời Trang & Đồ Chơi Trẻ Em', ['đồ chơi trẻ em', 'đồ chơi cho bé', 'lego', 'xe chòi chân', 'xe đẩy', 'quần áo trẻ em', 'đồ sơ sinh', 'áo cho bé', 'váy bé gái', 'đồ bộ bé'], 3],

  // Công nghệ & Xe cộ
  ['Công Nghệ & Điện Tử', 'Ốp Lưng, Cáp Sạc, Pin & Tai Nghe', ['ốp lưng', 'cường lực', 'cáp sạc', 'củ sạc', 'sạc nhanh', 'sạc dự phòng', 'pin dự phòng', 'tai nghe', 'bluetooth', 'loa mini', 'loa bluetooth'], 3],
  ['Công Nghệ & Điện Tử', 'Điện Thoại, Laptop & Phụ Kiện PC', ['iphone', 'ipad', 'macbook', 'laptop', 'chuột không dây', 'bàn phím cơ', 'bàn phím', 'webcam', 'màn hình', 'ram', 'ssd', 'nintendo', 'tay cầm game'], 3],
  ['Công Nghệ & Điện Tử', 'Camera, Đèn LED & Smart Home', ['camera', 'cam hành trình', 'đèn led', 'đèn bàn', 'đèn ngủ', 'ổ cắm điện', 'công tắc thông minh'], 2],
  ['Ô Tô, Xe Máy & Thể Thao', 'Phụ Kiện Ô Tô & Xe Máy', ['ô tô', 'xe hơi', 'xe máy', 'mũ bảo hiểm', 'nón bảo hiểm', 'gạt mưa', 'bọc vô lăng', 'thảm lót sàn', 'dầu nhớt', 'bơm lốp'], 3],
  ['Ô Tô, Xe Máy & Thể Thao', 'Đồ Câu Cá, Gym & Thể Thao', ['câu cá', 'cần câu', 'mồi câu', 'pickleball', 'vợt cầu lông', 'bóng đá', 'thảm yoga', 'tạ tay', 'dây kháng lực', 'áo thể thao'], 3],

  // Sức khỏe & Y tế
  ['Sức Khỏe & Y Tế', 'TPCN, Vitamin & Thực Phẩm Chức Năng', ['vitamin', 'omega 3', 'canxi', 'kẽm', 'magie', 'sắt', 'probiotic', 'tpcn', 'viên uống', 'giải độc gan', 'xương khớp', 'giảm cân'], 3],
  ['Sức Khỏe & Y Tế', 'Thiết Bị Y Tế, Khẩu Trang & Dầu Xoa', ['máy đo huyết áp', 'máy đo đường huyết', 'nhiệt kế', 'khẩu trang', 'dầu gió', 'cao dán', 'miếng dán', 'máy massage', 'gối massage'], 3],

  // Sở thích, Thú cưng, Sách & Quà Tết
  ['Thú Cưng, Sách & Handmade', 'Thức Ăn, Cát & Phụ Kiện Chó Mèo', ['thức ăn cho mèo', 'thức ăn cho chó', 'hạt cho mèo', 'hạt cho chó', 'pate mèo', 'cát vệ sinh', 'cát mèo', 'sữa tắm chó mèo', 'thú cưng', 'pet'], 3],
  ['Thú Cưng, Sách & Handmade', 'Sách, Truyện & Văn Phòng Phẩm', ['sách', 'truyện', 'tiểu thuyết', 'combo sách', 'vở', 'bút bi', 'bút lông', 'sổ tay', 'sticker', 'văn phòng phẩm'], 2],
  ['Thú Cưng, Sách & Handmade', 'Len Sợi, Handmade & Phụ Kiện Tiệc', ['len sợi', 'đan móc', 'kim móc', 'chỉ thêu', 'handmade', 'phụ kiện sinh nhật', 'bóng bay', 'nến thơm'], 3],
  ['Mùa Vụ & Quà Tặng', 'Bao Lì Xì, Hoa & Đồ Trang Trí Tết', ['lì xì', 'bao lì xì', 'trang trí tết', 'cây mai', 'cây đào', 'hoa giả', 'giỏ quà tết', 'hộp quà tết', 'quà tặng'], 3],
  ['Săn Sale & Affiliate Tổng Hợp', 'Mã Giảm Giá, Voucher & Săn Deal Shopee', ['săn sale', 'mã giảm giá', 'voucher', 'freeship', 'mã shopee', 'deal hời', 'hoàn xu', 'flash sale', 'khung giờ vàng'], 2],
];

const KW_CACHE = new Map();
function hasKw(kw, text) {
  let rx = KW_CACHE.get(kw);
  if (!rx) {
    const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rx = new RegExp(`(?<![0-9a-zA-ZÀ-ỹ])${esc}(?![0-9a-zA-ZÀ-ỹ])`, 'u');
    KW_CACHE.set(kw, rx);
  }
  return rx.test(text);
}

function classifyShopeeProduct(ad, urlProdName = '') {
  const norm = s => String(s || '').normalize('NFKC').normalize('NFC');
  const pnRaw = norm(ad.page_name);
  const titleRaw = norm(ad.title).replace(/\{\{[^}]+\}\}/g, '');
  const bodyRaw = norm(ad.body).replace(/\{\{[^}]+\}\}/g, '');
  const urlNameRaw = norm(urlProdName);
  const textNoUrl = `${urlNameRaw} ${titleRaw} ${bodyRaw}`.replace(/https?:\/\/\S+/gi, '').trim();

  if (textNoUrl.length < 15 && pnRaw.length < 25) {
    return { cat: 'Chưa Ghi Tên SP (Chỉ Gắn Link)', prod: 'Chỉ Gắn Link Shopee (Ẩn Tên SP)' };
  }

  const pn = pnRaw.toLowerCase();
  const head = `${urlNameRaw} ${titleRaw} ${bodyRaw.slice(0, 180)}`.toLowerCase();
  const body = `${urlNameRaw} ${bodyRaw}`.toLowerCase();

  let bestScore = 0;
  let best = null;
  for (const [cat, prod, kws, boost] of SHOPEE_PRODUCT_RULES) {
    let score = 0;
    for (const kw of kws) {
      if (hasKw(kw, head)) score += 4 + boost;
      else if (hasKw(kw, pn)) score += 3 + boost;
      else if (hasKw(kw, body)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = { cat, prod };
    }
  }
  if (best && bestScore >= 2) return best;

  // Fallback to VietAdSpy rules if matched strongly
  const legacy = classifyProductLevels({ ...ad, title: `${ad.title || ''} ${urlProdName}`.trim() });
  if (legacy.subproduct && legacy.subproduct !== 'Sản Phẩm Tiện Ích Khác') {
    return { cat: legacy.category, prod: legacy.subproduct };
  }

  if (textNoUrl.length < 22) {
    return { cat: 'Chưa Ghi Tên SP (Chỉ Gắn Link)', prod: 'Chỉ Gắn Link Shopee (Ẩn Tên SP)' };
  }
  return { cat: 'Hàng Tiêu Dùng & Tiện Ích Khác', prod: 'Sản Phẩm Tiện Ích Khác' };
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const raw = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const resolvedMap = JSON.parse(fs.readFileSync(RESOLVED_SRC, 'utf8'));
const ads = raw.ads || [];

const compact = [];
const pages = new Set();
const prodCounts = {};
const itemIds = new Set();
let droppedNonProduct = 0;

const CANON_PROD = {
  'Áo Khoác, Quần Áo & Nội Y': 'Áo Khoác, Áo Thun & Áo Sơ Mi',
  'Váy Đầm Thiết Kế & Áo Dài': 'Váy Đầm, Chân Váy & Áo Dài',
  'Kem Nám, Chống Nắng & Skincare': 'Serum, Kem Dưỡng & Chống Nắng',
  'Dầu Gội Thảo Dược & Sữa Tắm': 'Dầu Gội, Dưỡng Tóc & Sữa Tắm',
  'Nước Hoa & Tinh Dầu': 'Nước Hoa, Tinh Dầu & Khử Mùi',
  'Giày Thể Thao & Giày Da': 'Giày Thể Thao, Sandal & Dép',
  'Đồ Sơ Sinh & Sữa Tã Mẹ Bé': 'Sữa Bột, Bỉm Tã & Đồ Ăn Dặm',
  'TPCN, Sâm, Đông Y & Thảo Mộc': 'TPCN, Vitamin & Thực Phẩm Chức Năng',
  'Nồi Điện, Thiết Bị Bếp & Máy Sấy': 'Nồi Chiên, Máy Xay & Thiết Bị Bếp',
  'Máy Hút Bụi & Robot Lau Nhà': 'Máy Hút Bụi, Bàn Ủi & Gia Dụng Điện',
  'Đồ Chơi Trẻ Em': 'Thời Trang & Đồ Chơi Trẻ Em',
  'Bàn Học Chống Gù & Xe Đẩy Bé': 'Thời Trang & Đồ Chơi Trẻ Em',
  'Phụ Kiện Ô Tô & Thảm Sàn': 'Phụ Kiện Ô Tô & Xe Máy',
  'Trà Vùng Cao & Cà Phê': 'Cà Phê, Trà Sữa & Matcha',
  'Đặc Sản & Đồ Ăn Vặt COD': 'Bánh Kẹo, Hạt Dinh Dưỡng & Đồ Ăn Vặt',
  'Gọng Kính & Tròng Kính Cận': 'Đồng Hồ, Trang Sức & Mắt Kính',
  'Đồng Hồ Đeo Tay': 'Đồng Hồ, Trang Sức & Mắt Kính',
  'iPhone, Laptop & PC Gaming': 'Điện Thoại, Laptop & Phụ Kiện PC',
};

const CANON_CAT = {
  'Thời Trang, Quần Áo & Xưởng May': 'Thời Trang & Phụ Kiện',
  'Mỹ Phẩm, Nước Hoa & Vật Tư Salon': 'Mỹ Phẩm & Làm Đẹp',
  'Gia Dụng Thông Minh, Bếp & Điện Máy': 'Nhà Cửa & Gia Dụng',
  'Nội Thất, Đồ Gỗ, VLXD & Phòng Tắm': 'Nhà Cửa & Gia Dụng',
  'Chăn Ga Gối Nệm & Đồ Ngủ': 'Nhà Cửa & Gia Dụng',
  'Giày Dép, Túi Xách & Đồ Da': 'Thời Trang & Phụ Kiện',
  'Đồng Hồ, Trang Sức & Mắt Kính': 'Thời Trang & Phụ Kiện',
  'Mẹ & Bé, Đồ Chơi & Bàn Chống Gù': 'Mẹ & Bé',
  'Yến Sào, Đặc Sản & Thực Phẩm COD': 'Thực Phẩm & Đồ Uống',
  'Công Nghệ, Camera & Loa Audio': 'Công Nghệ & Điện Tử',
  'Sức Khỏe, Đông Y & Thiết Bị Y Tế': 'Sức Khỏe & Y Tế',
};

const OFFICIAL_BRAND_RX = /\b(official|official\s*store|flagship|mall|shopee\s*mall|vietnam|việt\s*nam|cosmetics|skincare|pharma|medicare|homelab|jewelry|diamond|foods|milk|authorized|aar|group|corp)\b|chính\s*hãng|thương\s*hiệu|độc\s*quyền|nhà\s*máy|công\s*ty\s*(tnhh|cổ\s*phần)/i;
const BRAND_SUFFIX_RX = /\b(store|studio|lab|coffee|tea|fashion|beauty|watch|audio|tech|mobile|motor)\b|\.(vn|com)\b/i;
const RETAILER_NAME_RX = /^(shopee|review|chị em|tạp hóa|decor|xinh|gu của nàng|outfit|góc của|mặc gì|săn sale|deal|mã giảm|tổng hợp|kho sỉ|shop |túi vải lọc)/i;
const KNOWN_BRANDS = new Set([
  'censto', 'enchanteur', 'torriden', 'cocoon', 'coolmate', 'yody', 'ananas', 'bitis', "biti's",
  'canifa', 'gumac', 'juno', 'vascara', 'locknlock', 'sunhouse', 'elmich', 'kangaroo', 'karofi',
  'hawonkoo', 'cuckoo', 'toshiba', 'philips', 'panasonic', 'carslan', 'judydoll', 'black rouge',
  '3ce', 'rom&nd', 'peripera', 'bioderma', 'cetaphil', 'eucerin', 'senka', 'anessa', 'biore',
  'hada labo', 'rohto', 'colgate', 'tresemme', 'pantene', 'sunsilk', 'lifebuoy', 'dove',
  'vaseline', 'comfort', 'omo', 'nutriboost', 'milo', 'vinamilk', 'nescafe', 'sứ minh châu',
  'th true milk', 'colorkey', 'downy', 'romano', 'ambi pur', 'simple skincare', 'tsubaki', 'rihair',
]);

// Pre-compute unique Shopee shopIds per Facebook Page
const pageShopMap = new Map();
const pageAdsMeta = new Map();
for (const a of ads) {
  const rInfo = resolvedMap[a.shopee_link || ''];
  if (!rInfo || !rInfo.isProduct) continue;
  const pn = String(a.page_name || '').normalize('NFKC').trim();
  const pkey = String(a.page_id || pn);
  if (!pageShopMap.has(pkey)) pageShopMap.set(pkey, new Set());
  if (rInfo.shopId) pageShopMap.get(pkey).add(rInfo.shopId);
  if (!pageAdsMeta.has(pkey)) pageAdsMeta.set(pkey, { pn, texts: [], hasDirect: false });
  const m = pageAdsMeta.get(pkey);
  if (a.shopee_type === 'Shopee trực tiếp (shopee.vn)') m.hasDirect = true;
  if (m.texts.length < 4) m.texts.push(`${a.title || ''} ${String(a.body || '').slice(0, 180)}`.normalize('NFKC').toLowerCase());
}

const pageSellerType = new Map();
for (const [pkey, m] of pageAdsMeta.entries()) {
  const shopCnt = pageShopMap.get(pkey)?.size || 0;
  const pnLow = m.pn.toLowerCase();
  const bodyHead = m.texts.join(' ');
  const isRetName = RETAILER_NAME_RX.test(pnLow) || pnLow === 'shopee';
  let isBrand = false;
  if (!isRetName && shopCnt <= 2) {
    if ([...KNOWN_BRANDS].some(kb => pnLow.includes(kb))) isBrand = true;
    else if (OFFICIAL_BRAND_RX.test(m.pn)) isBrand = true;
    else if (shopCnt <= 1 && BRAND_SUFFIX_RX.test(m.pn) && (m.hasDirect || bodyHead.includes('chính hãng') || bodyHead.includes('official'))) isBrand = true;
    else if (shopCnt <= 1 && (bodyHead.includes('gian hàng chính hãng') || bodyHead.includes('shopee mall') || bodyHead.includes('official store'))) isBrand = true;
  }
  pageSellerType.set(pkey, isBrand ? 'BRAND' : 'RETAILER');
}

const safeSlice = (s, n) => [...String(s || '')].slice(0, n).join('');
for (const a of ads) {
  const rInfo = resolvedMap[a.shopee_link || ''];
  if (!rInfo || !rInfo.isProduct) {
    droppedNonProduct++;
    continue;
  }
  const urlProdName = rInfo.productNameFromUrl || '';
  let { cat, prod } = classifyShopeeProduct(a, urlProdName);
  prod = CANON_PROD[prod] || prod;
  cat = CANON_CAT[cat] || cat;
  const body = String(a.body || '').normalize('NFKC').trim();
  const cleanTitle = String(a.title || '').normalize('NFKC').replace(/\{\{[^}]+\}\}/g, '').trim() || urlProdName;
  const firstLine = safeSlice(body.split(/\r?\n/).map(l => l.replace(/\{\{[^}]+\}\}/g, '').trim()).find(l => l.length > 4) || cleanTitle || urlProdName || '', 140);
  const pid = String(a.page_id || '');
  const pn = String(a.page_name || '').normalize('NFKC').trim();
  const pkey = pid || pn;
  if (pid) pages.add(pid);
  prodCounts[prod] = (prodCounts[prod] || 0) + 1;
  const canonicalProdUrl = rInfo.shopId && rInfo.itemId
    ? `https://shopee.vn/product/${rInfo.shopId}/${rInfo.itemId}`
    : (rInfo.finalUrl ? rInfo.finalUrl.split('?')[0] : a.shopee_link);
  if (rInfo.itemId) itemIds.add(`${rInfo.shopId || ''}.${rInfo.itemId}`);

  const row = {
    id: String(a.ad_id),
    pid,
    pn,
    st: pageSellerType.get(pkey) || 'RETAILER',
    sc: pageShopMap.get(pkey)?.size || 1,
    sd: a.start_date || '',
    d: Number(a.days_running || 1),
    v: Number(a.variants || 1),
    ws: Number(a.win_score || 1),
    fmt: a.format || '-',
    cta: a.cta || '-',
    lt: a.shopee_type || 'Khác',
    sl: a.shopee_link || '',
    ru: canonicalProdUrl,
    cat,
    sub: prod,
    hk: firstLine,
    t: safeSlice(cleanTitle, 160),
    b: safeSlice(body, 460),
  };
  if (a.link_url && a.link_url !== a.shopee_link) {
    row.lu = String(a.link_url).slice(0, 320);
  }
  compact.push(row);
}

const payload = {
  meta: {
    title: 'ShopeeAdsSpy — Phân Tích Quảng Cáo Link Sản Phẩm Shopee (VN)',
    country: 'VN',
    date: '2026-12-15',
    total_ads: compact.length,
    total_pages: pages.size,
    total_products: Object.keys(prodCounts).length,
    total_unique_items: itemIds.size,
    dropped_non_product: droppedNonProduct,
  },
  ads: compact,
};

fs.writeFileSync(OUT_FILE, JSON.stringify(payload), 'utf8');
const mb = (fs.statSync(OUT_FILE).size / (1024 * 1024)).toFixed(2);
const brandAds = compact.filter(x => x.st === 'BRAND').length;
const retAds = compact.length - brandAds;
const brandPages = new Set(compact.filter(x => x.st === 'BRAND').map(x => x.pid || x.pn)).size;
const retPages = new Set(compact.filter(x => x.st === 'RETAILER').map(x => x.pid || x.pn)).size;
console.log(`Built ${OUT_FILE}: ${compact.length} PRODUCT-LINK ads (BRAND: ${brandAds} ads / ${brandPages} pages | RETAILER: ${retAds} ads / ${retPages} pages), ${itemIds.size} unique Shopee itemIds, ${Object.keys(prodCounts).length} product lines, ${mb} MB`);
for (const [k, v] of Object.entries(prodCounts).sort((a, b) => b[1] - a[1]).slice(0, 20)) {
  console.log(`  ${k}: ${v}`);
}
