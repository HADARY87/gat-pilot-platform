# -*- coding: utf-8 -*-
import numpy as np
from manim import *


class CircuitFlowIntro(Scene):
    def construct(self):
        self.camera.background_color = "#F1F5F9"

        EMERALD = "#15803D"
        BLUE = "#1D4ED8"
        BLUE_DARK = "#1E3A8A"
        AMBER = "#B45309"
        RED = "#DC2626"
        SLATE = "#0F172A"

        # خلفية لوحة تجارب خفيفة
        board = RoundedRectangle(width=11.2, height=6.5, corner_radius=0.28, fill_color="#FFFFFF", fill_opacity=1, stroke_color="#CBD5E1", stroke_width=2.5).move_to([0, -0.1, 0])
        dots = VGroup(*[
            Dot([x, y, 0], radius=0.025, color="#CBD5E1")
            for x in np.arange(-5.0, 5.2, 0.7)
            for y in np.arange(-2.8, 2.8, 0.7)
        ])

        hw, hh, cy = 4.0, 1.95, -0.35
        wire_outer = RoundedRectangle(width=hw * 2, height=hh * 2, corner_radius=0.38, stroke_color="#1E293B", stroke_width=9, fill_opacity=0).move_to([0, cy, 0])
        wire_inner = RoundedRectangle(width=hw * 2, height=hh * 2, corner_radius=0.38, stroke_color="#64748B", stroke_width=3, fill_opacity=0).move_to([0, cy, 0])

        # بطارية بتفاصيل أقطاب (+) و (-)
        batt_box = RoundedRectangle(width=1.25, height=1.85, corner_radius=0.14, fill_color="#EFF6FF", fill_opacity=1, stroke_color=BLUE_DARK, stroke_width=3.5).move_to([-hw, cy, 0])
        batt_pos = Line([-hw - 0.35, cy + 0.45, 0], [-hw + 0.35, cy + 0.45, 0], color=RED, stroke_width=7)
        batt_neg = Line([-hw - 0.22, cy - 0.45, 0], [-hw + 0.22, cy - 0.45, 0], color=SLATE, stroke_width=5)
        batt_lbl = VGroup(
            Text("12V", font="Segoe UI", font_size=22, weight=BOLD, color=BLUE_DARK),
            Text("DC", font="Segoe UI", font_size=14, weight=BOLD, color="#475569"),
        ).arrange(DOWN, buff=0.02).next_to(batt_box, LEFT, buff=0.16)

        def resistor_zig(center, color, label, sub):
            bg = RoundedRectangle(width=2.15, height=0.92, corner_radius=0.14, fill_color="#FFFBEB", fill_opacity=1, stroke_color=color, stroke_width=3).move_to(center)
            cx, c_y = center[0], center[1]
            pts = [
                [cx - 0.85, c_y, 0], [cx - 0.62, c_y + 0.24, 0], [cx - 0.36, c_y - 0.24, 0],
                [cx - 0.10, c_y + 0.24, 0], [cx + 0.16, c_y - 0.24, 0], [cx + 0.42, c_y + 0.24, 0],
                [cx + 0.65, c_y - 0.24, 0], [cx + 0.85, c_y, 0],
            ]
            zig = VMobject(color=color, stroke_width=4.5).set_points_as_corners(pts)
            top_lbl = Text(label, font="Segoe UI", font_size=20, weight=BOLD, color=SLATE).next_to(bg, UP, buff=0.08)
            bot_lbl = Text(sub, font="Segoe UI", font_size=15, color="#475569").next_to(bg, DOWN, buff=0.06)
            return VGroup(bg, zig, top_lbl, bot_lbl)

        r1 = resistor_zig(np.array([-1.45, cy + hh, 0.0]), AMBER, "R1 = 4 Ω", "ΔV1 = 8 V")
        r2 = resistor_zig(np.array([1.75, cy + hh, 0.0]), EMERALD, "R2 = 2 Ω", "ΔV2 = 4 V")

        hud = VGroup(
            RoundedRectangle(width=9.6, height=0.95, corner_radius=0.16, fill_color="#0F172A", fill_opacity=0.96, stroke_color=EMERALD, stroke_width=2.5),
            Text("KCL: ΣI_in = ΣI_out   |   KVL: ΣΔV = 0   |   I = 2.0 A", font="Segoe UI", font_size=22, weight=BOLD, color="#F8FAFC"),
        ).move_to([0, 2.85, 0])

        t_prog = ValueTracker(0.0)

        def point_on_rect(u: float) -> np.ndarray:
            u = u % 1.0
            perim = 2 * (2 * hw + 2 * hh)
            d = u * perim
            if d < 2 * hw:
                return np.array([-hw + d, cy + hh, 0.0])
            d -= 2 * hw
            if d < 2 * hh:
                return np.array([hw, cy + hh - d, 0.0])
            d -= 2 * hh
            if d < 2 * hw:
                return np.array([hw - d, cy - hh, 0.0])
            d -= 2 * hw
            return np.array([-hw, cy - hh + d, 0.0])

        charges = always_redraw(lambda: VGroup(*[
            VGroup(
                Circle(radius=0.24, fill_color="#38BDF8", fill_opacity=0.28, stroke_width=0),
                Circle(radius=0.14, fill_color=BLUE, fill_opacity=1, stroke_color="#FFFFFF", stroke_width=2.2),
            ).move_to(point_on_rect(t_prog.get_value() + k / 12.0))
            for k in range(12)
        ]))

        self.add(board, dots, wire_outer, wire_inner, batt_box, batt_pos, batt_neg, batt_lbl, r1, r2, hud, charges)
        self.play(t_prog.animate.set_value(2.6), run_time=17.0, rate_func=linear)
        self.wait(2.0)