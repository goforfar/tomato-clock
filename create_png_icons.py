#!/usr/bin/env python3
from PIL import Image, ImageDraw
import os

def create_tomato_icon(size, filename, is_active=False):
    """创建番茄图标"""
    # 创建透明背景的图像
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # 计算番茄主体大小和位置
    tomato_size = int(size * 0.7)
    offset = (size - tomato_size) // 2
    
    # 根据状态选择番茄颜色
    if is_active:
        tomato_color = (220, 50, 50, 255)  # 计时状态：红色
    else:
        tomato_color = (50, 180, 50, 255)  # 非计时状态：绿色
    
    # 绘制番茄主体
    draw.ellipse([
        offset, offset + int(tomato_size * 0.2),
        offset + tomato_size, offset + tomato_size
    ], fill=tomato_color)
    
    # 绘制番茄顶部的绿色叶子
    leaf_color = (40, 120, 40, 255)  # 深绿色叶子
    leaf_height = int(tomato_size * 0.3)
    
    # 绘制几个小的叶子形状
    for i in range(3):
        x_offset = offset + int(tomato_size * (0.3 + i * 0.2))
        draw.ellipse([
            x_offset, offset,
            x_offset + int(tomato_size * 0.2), offset + leaf_height
        ], fill=leaf_color)
    
    # 保存图像
    img.save(filename, 'PNG')
    print(f"Created {filename} ({size}x{size}) - {'Active' if is_active else 'Inactive'}")

def main():
    # 确保icons目录存在
    icons_dir = 'icons'
    if not os.path.exists(icons_dir):
        os.makedirs(icons_dir)
    
    # 创建不同尺寸的图标
    sizes = [16, 48, 128]
    for size in sizes:
        create_tomato_icon(size, f'{icons_dir}/{size}.png', is_active=False)  # 绿色番茄（非计时状态）
        create_tomato_icon(size, f'{icons_dir}/{size}-active.png', is_active=True)  # 红色番茄（计时状态）
    
    print("All PNG icons created successfully!")

if __name__ == '__main__':
    main()