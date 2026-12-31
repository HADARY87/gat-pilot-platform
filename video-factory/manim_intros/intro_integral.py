# -*- coding: utf-8 -*-
import numpy as np
from manim import *


class IntegralAreaIntro(Scene):
    def construct(self):
        self.camera.background_color = "#F8FAFC"

        EMERALD = "#15803D"
        EMERALD_DARK = "#14532D"
        BLUE = "#1D4ED8"
        SLATE = "#334155"
        GRID = "#E2E8F0"

        x0, x1 = -5.1, 2.2
        road_y = -2.25

        grid = VGroup(
            *[Line([x0 - 0.3, y, 0], [x1 + 0.5, y, 0], color=GRID, stroke_width=1.4) for y in np.arange(-1.8, 3.3, 0.7)],
            *[Line([x, road_y, 0], [x, 3.3, 0], color=GRID, stroke_width=1.4) for x in np.arange(x0, x1 + 0.6, 0.8)],
        )

        road = Rectangle(width=8.6, height=0.72, fill_color="#334155", fill_opacity=1, stroke_width=0).move_to([-1.4, road_y - 0.36, 0])
        lane = DashedLine([-5.5, road_y - 0.36, 0], [2.7, road_y - 0.36, 0], color="#F8FAFC", stroke_width=4, dash_length=0.35)

        axis_y = Arrow([x0, road_y, 0], [x0, 3.35, 0], buff=0, color=SLATE, stroke_width=4, max_tip_length_to_length_ratio=0.06)
        axis_x = Arrow([x0, road_y, 0], [x1 + 0.75, road_y, 0], buff=0, color=SLATE, stroke_width=4, max_tip_length_to_length_ratio=0.06)
        lbl_x = Text("x", font="Segoe UI", font_size=22, weight=BOLD, color=SLATE).next_to(axis_x, RIGHT, buff=0.1)
        lbl_y = Text("f(x)", font="Segoe UI", font_size=22, weight=BOLD, color=SLATE).next_to(axis_y, UP, buff=0.08)

        def f_val(t_norm: float) -> float:
            return 0.55 + 3.45 * (t_norm ** 1.45)

        curve_pts = [
            np.array([x0 + (x1 - x0) * (i / 60.0), road_y + f_val(i / 60.0), 0.0])
            for i in range(61)
        ]
        curve = VMobject(color=EMERALD_DARK, stroke_width=7)
        curve.set_points_smoothly(curve_pts)

        n_tracker = ValueTracker(5)
        fill_tracker = ValueTracker(0.0)

        def build_rects():
            grp = VGroup()
            n = max(3, int(round(n_tracker.get_value())))
            p = float(np.clip(fill_tracker.get_value(), 0.0, 1.0))
            active_n = int(np.floor(p * n + 1e-9))
            partial = (p * n) - active_n
            dx = (x1 - x0) / n

            for i in range(n):
                if i < active_n:
                    h_scale = 1.0
                elif i == active_n and partial > 0.01:
                    h_scale = partial
                else:
                    continue

                left_x = x0 + i * dx
                mid_norm = ((i + 0.5) * dx) / (x1 - x0)
                h = f_val(mid_norm) * h_scale
                rect = Rectangle(
                    width=max(0.04, dx - 0.03),
                    height=max(0.04, h),
                    fill_color=EMERALD if n <= 6 else BLUE,
                    fill_opacity=0.28 if n <= 6 else 0.36,
                    stroke_color=EMERALD_DARK if n <= 6 else BLUE,
                    stroke_width=2.2 if n <= 6 else 1.5,
                )
                rect.move_to([left_x + dx / 2.0, road_y + h / 2.0, 0.0])
                grp.add(rect)
            return grp

        rects_grp = always_redraw(build_rects)

        car_t = ValueTracker(0.0)

        def build_car():
            t = float(np.clip(car_t.get_value(), 0.0, 1.0))
            cx = x0 + (x1 - x0 - 0.4) * t
            body = RoundedRectangle(width=1.05, height=0.36, corner_radius=0.08, fill_color=EMERALD, fill_opacity=1, stroke_color=EMERALD_DARK, stroke_width=3)
            cabin = Polygon(
                [-0.32, 0.18, 0],
                [-0.14, 0.46, 0],
                [0.24, 0.46, 0],
                [0.42, 0.18, 0],
                fill_color="#DCFCE7",
                fill_opacity=1,
                stroke_color=EMERALD_DARK,
                stroke_width=2.5,
            )
            w1 = Circle(radius=0.14, fill_color="#0F172A", fill_opacity=1, stroke_color="#FFFFFF", stroke_width=2).move_to([-0.30, -0.18, 0])
            w2 = Circle(radius=0.14, fill_color="#0F172A", fill_opacity=1, stroke_color="#FFFFFF", stroke_width=2).move_to([0.30, -0.18, 0])
            return VGroup(body, cabin, w1, w2).move_to([cx, road_y + 0.18, 0.0])

        car_grp = always_redraw(build_car)

        hud_bg = RoundedRectangle(width=3.25, height=4.4, corner_radius=0.2, fill_color="#FFFFFF", fill_opacity=0.98, stroke_color=EMERALD, stroke_width=3).move_to([4.15, 0.45, 0])
        hud_title = Text("RIEMANN SUM", font="Segoe UI", font_size=20, weight=BOLD, color=EMERALD_DARK).move_to([4.15, 2.15, 0])
        hud_eq = Text("∫ f(x) dx", font="Segoe UI", font_size=28, weight=BOLD, color=SLATE).move_to([4.15, 1.35, 0])
        lbl_n = always_redraw(lambda: Text(f"Strips: {int(round(n_tracker.get_value()))}", font="Segoe UI", font_size=22, weight=BOLD, color=BLUE).move_to([4.15, 0.35, 0]))
        lbl_p = always_redraw(lambda: Text(f"Area: {int(round(fill_tracker.get_value() * 100))}%", font="Segoe UI", font_size=22, weight=BOLD, color=EMERALD).move_to([4.15, -0.55, 0]))
        lbl_note = always_redraw(lambda: Text(
            "Coarse bars" if n_tracker.get_value() < 8 else "Fine bars",
            font="Segoe UI",
            font_size=19,
            weight=BOLD,
            color=SLATE,
        ).move_to([4.15, -1.35, 0]))

        self.add(grid, road, lane)
        self.play(Create(axis_y), Create(axis_x), FadeIn(lbl_x), FadeIn(lbl_y), Create(curve), FadeIn(hud_bg), FadeIn(hud_title), FadeIn(hud_eq), run_time=2.5)
        self.add(rects_grp, car_grp, lbl_n, lbl_p, lbl_note)
        self.play(fill_tracker.animate.set_value(1.0), car_t.animate.set_value(1.0), run_time=9.5, rate_func=smooth)
        self.wait(1.0)
        self.play(n_tracker.animate.set_value(14), run_time=2.2, rate_func=smooth)
        self.wait(4.0)