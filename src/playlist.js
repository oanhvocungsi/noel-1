// Danh sách nhạc nền tách riêng để chủ dự án dễ thêm bài sau.
// LƯU Ý BẢN QUYỀN:
// - Chỉ đưa file thu âm vào public/assets/audio/ khi đã có file hợp lệ và quyền sử dụng.
// - Khi đã có file (ví dụ Selamat Jingle Bells đã được cấp phép), thêm một mục dạng:
//   { id: 'selamat', title: 'Selamat Jingle Bells', src: './assets/audio/selamat-jingle-bells.mp3' }

export const PLAYLIST = [
  {
    id: 'jingle-bells',
    title: 'Jingle Bells (Vui tươi)',
    synth: 'jingle', // Giai điệu 1857 hết bản quyền, tự tổng hợp bằng Web Audio
  },
  {
    id: 'wish-merry',
    title: 'We Wish You a Merry Christmas',
    synth: 'wish', // Giai điệu cổ truyền hết bản quyền
  },
  {
    id: 'snow-waltz',
    title: 'Đêm Hồng Tuyết (Hộp nhạc)',
    synth: 'waltz', // Giai điệu hộp nhạc tự viết
  },
];
