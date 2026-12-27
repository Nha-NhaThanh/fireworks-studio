# Fireworks Show Editor v2.0

Ứng dụng biên tập và trình diễn pháo hoa đồng bộ âm nhạc theo dòng thời gian (Timeline-based Fireworks Composer), xây dựng bằng **React + TypeScript + Canvas 2D + Web Audio API + IndexedDB**.

## Cấu trúc thư mục

```text
src/
├── components/
│   ├── FireworkCanvas.tsx      # Màn hình sân khấu 16:9, chọn/kéo điểm nổ & giàn phóng
│   ├── FireworkLibrary.tsx     # Thư viện mẫu pháo hoa, tạo mẫu tùy chỉnh & Audio Mixer
│   └── FireworkEditor.tsx      # Bảng chỉnh sửa thông số vật lý & gán âm thanh từng pháo
├── models/
│   ├── FireworkModel.ts        # Factory & chuẩn hóa dữ liệu sự kiện, tính Launch Time
│   ├── FireworkParticle.ts     # Mô hình hạt sáng & lịch sử vệt đuôi
│   ├── FireworkRocket.ts       # Tính toán quỹ đạo bay cong Bezier theo tiến độ
│   ├── FireworkExplosion.ts    # Sinh hạt theo 10 hình dạng pháo hoa (Peony, Willow, Heart...)
│   └── FireworkPresets.ts      # Bộ 10 mẫu pháo hoa mặc định kèm âm thanh tương ứng
├── engines/
│   ├── FireworkRenderer.ts     # Bộ kết xuất Canvas 2D (additive glow, smoke, quỹ đạo)
│   ├── ParticleEngine.ts       # Quản lý vòng đời hạt, giới hạn particle & tua snapshot
│   ├── FireworkPhysics.ts      # Mô phỏng trọng lực, lực cản không khí và hiệu ứng nhấp nháy
│   └── FireworkAnimation.ts    # Bộ điều phối mô phỏng theo thời gian thực & phát sự kiện âm thanh
├── audio/
│   ├── FireworkSoundEngine.ts  # Bộ tổng hợp âm thanh Web Audio API (tiếng phóng, rít, nổ, lách tách)
│   ├── SoundManager.ts         # Quản lý bus âm lượng, polyphony limit, stereo pan & file SFX tùy chỉnh
│   └── SoundPresets.ts         # Danh sách preset âm thanh tích hợp sẵn
├── types/
│   ├── firework.ts
│   ├── audio.ts
│   └── project.ts
└── utils/
    ├── storage.ts              # Lưu trữ dự án tự động vào IndexedDB & migrate dữ liệu cũ
    └── musicSync.ts            # Giải mã waveform & đồng bộ nhiều track nhạc nền với Timeline
```

## Cài đặt và chạy dự án

```bash
npm install
npm run dev
```

Kiểm tra kiểu TypeScript và đóng gói production:

```bash
npm run typecheck
npm run build
```
