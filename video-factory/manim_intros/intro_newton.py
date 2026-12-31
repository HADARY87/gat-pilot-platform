# -*- coding: utf-8 -*-
import numpy as np
from manim import *


class NewtonCartIntro(Scene):
    def construct(self):
        self.camera.background_color = "#F1F5F9"

        EMERALD = "#15803D"
        EMERALD_DARK = "#14532D"
        BLUE = "#1D4ED8"
        BLUE_DARK = "#1E3A8A"
        RED = "#DC2626"
        SLATE = "#0F172A"

        grid = VGroup(
            *[Line([-6.2, y, 0], [6.2, y, 0], color="#E2E8F0", stroke_width=1.2) for y in np.arange(-1.5, 3.5, 0.7)],
            *[Line([x, -2.0, 0], [x, 3.5, 0], color="#E2E8F0", stroke_width=1.0) for x in np.arange(-5.5, 6.0, 1.0)],
        )
        road_bg = Rectangle(width=12.8, height=1.35, fill_color="#1E293B", fill_opacity=1, stroke_width=0).move_to([0, -2.25, 0])
        curb = Rectangle(width=12.8, height=0.14, fill_color="#CBD5E1", fill_opacity=1, stroke_width=0).move_to([0, -1.55, 0])
        rail_top = Line([-6.0, -1.48, 0], [6.0, -1.48, 0], color="#94A3B8", stroke_width=5)
        sleepers = VGroup(*[
            Rectangle(width=0.22, height=0.12, fill_color="#475569", fill_opacity=1, stroke_width=0).move_to([x, -1.62, 0])
            for x in np.arange(-5.6, 5.8, 0.65)
        ])
        ticks = VGroup(*[
            VGroup(
                Line([x, -1.85, 0], [x, -2.05, 0], color="#E2E8F0", stroke_width=2),
                Text(f"{int(x + 3)}m", font="Segoe UI", font_size=14, color="#CBD5E1").move_to([x, -2.28, 0]),
            )
            for x in np.arange(-3.0, 4.0, 1.5)
        ])

        hud = VGroup(
            RoundedRectangle(width=8.6, height=1.05, corner_radius=0.16, fill_color="#FFFFFF", fill_opacity=0.98, stroke_color=BLUE, stroke_width=3),
            Rectangle(width=0.16, height=1.05, fill_color=BLUE, fill_opacity=1, stroke_width=0).move_to([-4.22, 0, 0]),
        ).move_to([0, 2.55, 0])

        cart_x = ValueTracker(-2.5)
        phase = ValueTracker(0.0)

        def wheel_obj(center, radius, angle_rad):
            tire = Circle(radius=radius, fill_color="#0F172A", fill_opacity=1, stroke_color="#334155", stroke_width=3).move_to(center)
            rim = Circle(radius=radius * 0.62, fill_color="#E2E8F0", fill_opacity=1, stroke_color="#64748B", stroke_width=2).move_to(center)
            spokes = VGroup(*[
                Line(
                    center + radius * 0.58 * np.array([np.cos(angle_rad + k * PI / 3), np.sin(angle_rad + k * PI / 3), 0]),
                    center - radius * 0.58 * np.array([np.cos(angle_rad + k * PI / 3), np.sin(angle_rad + k * PI / 3), 0]),
                    color="#475569", stroke_width=2.5,
                )
                for k in range(3)
            ])
            hub = Circle(radius=radius * 0.22, fill_color=BLUE_DARK, fill_opacity=1, stroke_width=0).move_to(center)
            return VGroup(tire, rim, spokes, hub)

        def build_cart():
            x = cart_x.get_value()
            p = phase.get_value()
            ang = -(x + 2.5) * 2.1
            shadow = Ellipse(width=2.6, height=0.26, fill_color="#0F172A", fill_opacity=0.28, stroke_width=0).move_to([x, -1.46, 0])
            chassis = RoundedRectangle(width=2.45, height=0.24, corner_radius=0.06, fill_color="#334155", fill_opacity=1, stroke_width=0).move_to([x, -0.96, 0])
            body = RoundedRectangle(width=2.25, height=1.02, corner_radius=0.14, fill_color="#FFFFFF", fill_opacity=1, stroke_color=BLUE_DARK, stroke_width=3.5).move_to([x, -0.35, 0])
            stripe = Rectangle(width=2.21, height=0.22, fill_color="#DBEAFE", fill_opacity=1, stroke_width=0).move_to([x, -0.05, 0])
            mass_txt = VGroup(
                Text("m = 4.0 kg", font="Segoe UI", font_size=24, weight=BOLD, color=SLATE),
                Text("F_net = 16 N ->", font="Segoe UI", font_size=16, weight=BOLD, color=BLUE_DARK),
            ).arrange(DOWN, buff=0.06).move_to([x, -0.42, 0])

            w1 = wheel_obj(np.array([x - 0.72, -1.16, 0.0]), 0.31, ang)
            w2 = wheel_obj(np.array([x + 0.72, -1.16, 0.0]), 0.31, ang)

            pulse = 1.0 + 0.10 * np.sin(p * 2 * PI)
            f1_line = Arrow([x + 1.15, -0.35, 0], [x + 3.05 * pulse, -0.35, 0], buff=0, color=EMERALD, stroke_width=9, max_tip_length_to_length_ratio=0.16)
            f1_pill = VGroup(
                RoundedRectangle(width=1.45, height=0.42, corner_radius=0.09, fill_color="#DCFCE7", fill_opacity=1, stroke_color=EMERALD, stroke_width=2),
                Text("F1 = 20 N", font="Segoe UI", font_size=18, weight=BOLD, color=EMERALD_DARK),
            ).next_to(f1_line, UP, buff=0.1)

            f2_line = Arrow([x - 1.15, -0.35, 0], [x - 2.35, -0.35, 0], buff=0, color=RED, stroke_width=8, max_tip_length_to_length_ratio=0.22)
            f2_pill = VGroup(
                RoundedRectangle(width=1.25, height=0.42, corner_radius=0.09, fill_color="#FEE2E2", fill_opacity=1, stroke_color=RED, stroke_width=2),
                Text("f = 4 N", font="Segoe UI", font_size=18, weight=BOLD, color=RED),
            ).next_to(f2_line, UP, buff=0.1)

            acc_arrow = Arrow([x - 0.6, 0.42, 0], [x + 1.25, 0.42, 0], buff=0, color=BLUE, stroke_width=6, max_tip_length_to_length_ratio=0.18)
            acc_lbl = Text("a = +4.0 m/s^2", font="Segoe UI", font_size=17, weight=BOLD, color=BLUE).next_to(acc_arrow, UP, buff=0.06)

            return VGroup(shadow, chassis, body, stripe, mass_txt, w1, w2, f1_line, f1_pill, f2_line, f2_pill, acc_arrow, acc_lbl)

        hud_txt = always_redraw(lambda: Text(
            f"F_net = 16 N  |  a = 4.0 m/s^2  |  dx = {cart_x.get_value() + 2.5:+.2f} m",
            font="Segoe UI", font_size=19, weight=BOLD, color=SLATE,
        ).move_to([0.08, 2.55, 0]))

        cart_grp = always_redraw(build_cart)
        self.add(grid, road_bg, curb, sleepers, rail_top, ticks, hud, hud_txt)
        self.play(FadeIn(cart_grp, shift=UP * 0.2), run_time=1.5)
        self.play(cart_x.animate.set_value(2.6), phase.animate.set_value(2.5), run_time=27.0, rate_func=smooth)
        self.play(cart_x.animate.set_value(-1.0), phase.animate.set_value(4.5), run_time=8.5, rate_func=smooth)