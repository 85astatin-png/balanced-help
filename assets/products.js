// 80 ağırlık: 1 kg ... 80 kg. Mağazadaki ürün kimlikleri aynı olmalı.
export const COUNT = 80;
export const productId = (kg) => `weight.kg${String(kg).padStart(2, '0')}`;
