# -*- coding: utf-8 -*-
import numpy as np
from manim import *


class PhotoelectricIntro(Scene):
    def construct(self):
        self.camera.background_color = "#0F172A"

        PURPLE = "#A855F7"
        CYAN = "#38BDF8"
        AMBER = "#FBBF24"

        # شبكة خفيفة في الخلفية
        grid = VGroup(*[Line([-6.2, y, 0], [6.2, y, 0], color="#1E293B", stroke_width=1.2) for y in np.arange(-2.5, 3.6, 0.85)])

        # لوح معدني متعدد الطبقات
        plate_base = RoundedRectangle(width=10.4, height=1.15, corner_radius=0.18, fill_color="#334155", fill_opacity=1, stroke_color="#94A3B8", stroke_width=3).move_to([0, -2.35, 0])
        plate_top = RoundedRectangle(width=10.4, height=0.26, corner_radius=0.08, fill_color="#64748B", fill_opacity=1, stroke_width=0).move_to([0, -1.9, 0])
        plate_lbl = Text("CATHODE  (Work Function Φ)", font="Segoe UI", font_size=22, weight=BOLD, color="#F8FAFC").move_to([0, -2.42, 0])

        # مصدر فوتوني في الأعلى يسار
        lamp = VGroup(
            RoundedRectangle(width=1.8, height=0.72, corner_radius=0.14, fill_color="#1E293B", fill_opacity=1, stroke_color=PURPLE, stroke_width=3),
            Text("UV / hv", font="Segoe UI", font_size=20, weight=BOLD, color=PURPLE),
        ).move_to([-4.3, 2.55, 0])

        hud = VGroup(
            RoundedRectangle(width=8.6, height=0.92, corner_radius=0.15, fill_color="#1E293B", fill_opacity=0.95, stroke_color=PURPLE, stroke_width=2.5),
            Text("E_photon = h·f   |   KE_max = h·f - Φ   (f > f₀)", font="Segoe UI", font_size=22, weight=BOLD, color="#F8FAFC"),
        ).move_to([1.2, 2.55, 0])

        photon_t = ValueTracker(0.0)
        elec_t = ValueTracker(0.0)

        def build_photon():
            t = float(np.clip(photon_t.get_value(), 0.0, 1.0))
            p0 = np.array([-3.6, 2.15, 0.0])
            p1 = np.array([-0.55, -1.78, 0.0])
            d = p1 - p0
            u = d / np.linalg.norm(d)
            n = np.array([-u[1], u[0], 0.0])

            # موجة ضوئية متصلة حتى موضع الفوتون الحالي
            pts = []
            steps = 40
            for i in range(steps + 1):
                s = (i / steps) * max(0.02, t)
                wave = 0.24 * np.sin(24.0 * s - 6.0 * t)
                pts.append(p0 + d * s + n * wave)
            beam = VMobject(color=PURPLE, stroke_width=5.5).set_points_smoothly(pts)

            head = p0 + d * t
            glow = VGroup(
                Circle(radius=0.38, fill_color=PURPLE, fill_opacity=0.25, stroke_width=0),
                Circle(radius=0.18, fill_color="#E9D5FF", fill_opacity=1, stroke_color=PURPLE, stroke_width=3),
            ).move_to(head)
            lbl = Text("hf", font="Segoe UI", font_size=20, weight=BOLD, color="#E9D5FF").next_to(head, UP + RIGHT, buff=0.12)
            return VGroup(beam, glow, lbl)

        def build_electron():
            t = float(np.clip(elec_t.get_value(), 0.0, 1.0))
            if t <= 0.01:
                return VGroup()
            p0 = np.array([-0.4, -1.75, 0.0])
            p1 = np.array([4.3, 1.75, 0.0])
            pos = p0 + (p1 - p0) * t

            flash = Circle(radius=0.75 * (1.0 - t * 0.7), fill_color=AMBER, fill_opacity=0.28 * (1.0 - t), stroke_width=0).move_to(p0)
            trail = Line(p0 + (p1 - p0) * max(0.0, t - 0.35), pos, color=CYAN, stroke_width=4, stroke_opacity=0.55)
            orb = VGroup(
                Circle(radius=0.40, fill_color=CYAN, fill_opacity=0.25, stroke_width=0),
                Circle(radius=0.25, fill_color=CYAN, fill_opacity=1, stroke_color="#FFFFFF", stroke_width=2.5),
                Text("e⁻", font="Segoe UI", font_size=20, weight=BOLD, color="#0F172A"),
            ).move_to(pos)
            ke_lbl = Text("KE_max", font="Segoe UI", font_size=18, weight=BOLD, color=AMBER).next_to(orb, UP, buff=0.1)
            return VGroup(flash, trail, orb, ke_lbl)

        photon = always_redraw(build_photon)
        electron = always_redraw(build_electron)

        self.add(grid, plate_base, plate_top, plate_lbl, lamp, hud, photon, electron)
        self.play(photon_t.animate.set_value(1.0), run_time=5.5, rate_func=linear)
        self.play(elec_t.animate.set_value(1.0), run_time=7.5, rate_func=smooth)
        self.wait(5.0)