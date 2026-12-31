# -*- coding: utf-8 -*-
import numpy as np
from manim import *


def fmt_val(v: float) -> str:
    if abs(v) < 0.005:
        return "0.00"
    return f"{v:+.2f}"


class TrigFerrisIntro(Scene):
    def construct(self):
        self.camera.background_color = "#F8FAFC"

        # إطار 960x640 بنسبة 3:2 -> x من -6 إلى +6، y من -4 إلى +4
        C = np.array([-1.45, 0.25, 0.0])
        R = 2.25
        GROUND_Y = -2.85

        EMERALD = "#15803D"
        EMERALD_DARK = "#14532D"
        BLUE = "#1D4ED8"
        RED = "#DC2626"
        AMBER = "#B45309"
        PURPLE = "#6D28D9"
        SLATE = "#334155"
        GRID = "#E2E8F0"

        # خلفية شبكية خفيفة وأرضية
        grid = VGroup(
            *[Line([-5.8, y, 0], [1.35, y, 0], color=GRID, stroke_width=1.5) for y in np.arange(-2.5, 3.6, 0.75)],
            *[Line([x, -2.8, 0], [x, 3.6, 0], color=GRID, stroke_width=1.5) for x in np.arange(-5.2, 1.4, 0.75)],
        )

        ground = Line([-5.9, GROUND_Y, 0], [1.45, GROUND_Y, 0], color=SLATE, stroke_width=6)
        grass = Rectangle(width=7.35, height=0.36, fill_color="#DCFCE7", fill_opacity=1, stroke_width=0)
        grass.move_to([-2.22, GROUND_Y - 0.18, 0])
        shadow = Ellipse(width=3.6, height=0.22, fill_color="#94A3B8", fill_opacity=0.35, stroke_width=0)
        shadow.move_to([C[0], GROUND_Y + 0.04, 0])

        # هيكل الدعامة المعدنية (A-frame)
        leg_l = Line(C, [C[0] - 1.55, GROUND_Y, 0], color="#475569", stroke_width=11)
        leg_r = Line(C, [C[0] + 1.55, GROUND_Y, 0], color="#475569", stroke_width=11)
        cross_1 = Line([C[0] - 0.92, -1.6, 0], [C[0] + 0.92, -1.6, 0], color="#64748B", stroke_width=6)
        cross_2 = Line([C[0] - 0.52, -0.8, 0], [C[0] + 0.52, -0.8, 0], color="#64748B", stroke_width=4)
        base_l = RoundedRectangle(width=0.55, height=0.18, corner_radius=0.05, fill_color="#334155", fill_opacity=1, stroke_width=0).move_to([C[0] - 1.55, GROUND_Y + 0.09, 0])
        base_r = RoundedRectangle(width=0.55, height=0.18, corner_radius=0.05, fill_color="#334155", fill_opacity=1, stroke_width=0).move_to([C[0] + 1.55, GROUND_Y + 0.09, 0])
        frame_legs = VGroup(shadow, leg_l, leg_r, cross_1, cross_2, base_l, base_r)

        # قطاعات الأرباع الأربعة
        q_colors = [EMERALD, BLUE, AMBER, PURPLE]
        q_names = ["Q1: ALL (+)", "Q2: SIN (+)", "Q3: TAN (+)", "Q4: COS (+)"]
        q_short = ["Q1  ALL +", "Q2  SIN +", "Q3  TAN +", "Q4  COS +"]
        q_pos = [
            np.array([0.75, 2.95, 0.0]),
            np.array([-4.65, 2.95, 0.0]),
            np.array([-4.65, -2.25, 0.0]),
            np.array([0.75, -2.25, 0.0]),
        ]
        q_sectors = VGroup(*[
            AnnularSector(
                inner_radius=0.01,
                outer_radius=R,
                start_angle=i * PI / 2,
                angle=PI / 2,
                arc_center=C,
                fill_color=q_colors[i],
                fill_opacity=0.0,
                stroke_width=0,
            )
            for i in range(4)
        ])

        q_badges = VGroup(*[
            VGroup(
                RoundedRectangle(
                    width=1.45,
                    height=0.46,
                    corner_radius=0.10,
                    fill_color="#FFFFFF",
                    fill_opacity=0.92,
                    stroke_color=q_colors[i],
                    stroke_width=2.5,
                ),
                Text(q_short[i], font="Segoe UI", font_size=15, weight=BOLD, color=q_colors[i]),
            ).move_to(q_pos[i])
            for i in range(4)
        ])

        outer_rim = Circle(radius=R, color=EMERALD_DARK, stroke_width=7).move_to(C)
        inner_rim = Circle(radius=R - 0.25, color="#94A3B8", stroke_width=2.5).move_to(C)

        # المحاور بمسافة أمان بعيدة عن لوحة القياسات
        ax_x = Line([C[0] - R - 0.40, C[1], 0], [C[0] + R + 0.35, C[1], 0], color="#475569", stroke_width=3.5)
        ax_y = Line([C[0], C[1] - R - 0.35, 0], [C[0], C[1] + R + 0.45, 0], color="#475569", stroke_width=3.5)
        lbl_x = Text("x", font="Segoe UI", font_size=22, weight=BOLD, color=SLATE).next_to(ax_x, RIGHT, buff=0.08)
        lbl_y = Text("y", font="Segoe UI", font_size=22, weight=BOLD, color=SLATE).next_to(ax_y, UP, buff=0.06)
        axes_grp = VGroup(ax_x, ax_y, lbl_x, lbl_y)

        theta = ValueTracker(20.0)

        def build_spokes_and_cabins():
            grp = VGroup()
            base_deg = theta.get_value()
            for k in range(8):
                ang = np.deg2rad(base_deg + k * 45)
                pin = C + np.array([R * np.cos(ang), R * np.sin(ang), 0.0])
                is_main = (k == 0)
                spoke = Line(C, pin, color=EMERALD_DARK if is_main else "#CBD5E1", stroke_width=5 if is_main else 2.2)
                hanger = Line(pin, pin + DOWN * 0.16, color="#334155", stroke_width=2.5)
                roof = Polygon(
                    pin + np.array([-0.19, -0.16, 0]),
                    pin + np.array([0.19, -0.16, 0]),
                    pin + np.array([0.13, -0.07, 0]),
                    pin + np.array([-0.13, -0.07, 0]),
                    fill_color=EMERALD if is_main else "#64748B",
                    fill_opacity=1,
                    stroke_width=0,
                )
                body = RoundedRectangle(
                    width=0.34,
                    height=0.22,
                    corner_radius=0.05,
                    fill_color="#DCFCE7" if is_main else "#FFFFFF",
                    fill_opacity=1,
                    stroke_color=EMERALD_DARK if is_main else "#64748B",
                    stroke_width=3 if is_main else 2,
                ).move_to(pin + DOWN * 0.27)
                grp.add(spoke, hanger, body, roof)
                if is_main:
                    halo = Circle(radius=0.13, fill_color="#FFFFFF", fill_opacity=0.95, stroke_color=EMERALD, stroke_width=3).move_to(pin)
                    grp.add(halo)
            return grp

        wheel_dynamic = always_redraw(build_spokes_and_cabins)
        hub = VGroup(
            Circle(radius=0.20, fill_color=EMERALD_DARK, fill_opacity=1, stroke_color="#FFFFFF", stroke_width=3).move_to(C),
            Dot(C, radius=0.06, color="#FFFFFF"),
        )

        def build_projections():
            deg = theta.get_value()
            rad = np.deg2rad(deg)
            px = C[0] + R * np.cos(rad)
            py = C[1] + R * np.sin(rad)
            foot = np.array([px, C[1], 0.0])
            pt = np.array([px, py, 0.0])
            grp = VGroup()

            mod_rad = np.deg2rad(deg % 360)
            if mod_rad > 0.06:
                grp.add(Arc(radius=0.58, start_angle=0, angle=mod_rad, arc_center=C, color=AMBER, stroke_width=5))

            if abs(np.cos(rad)) > 0.02:
                grp.add(Line(C, foot, color=BLUE, stroke_width=9))
            if abs(np.sin(rad)) > 0.02:
                grp.add(Line(foot, pt, color=RED, stroke_width=9))
            grp.add(Line(C, pt, color=EMERALD_DARK, stroke_width=6))
            grp.add(Circle(radius=0.09, fill_color=EMERALD, fill_opacity=1, stroke_color="#FFFFFF", stroke_width=2.5).move_to(pt))

            if abs(np.cos(rad)) > 0.14 and abs(np.sin(rad)) > 0.14:
                sx = 1.0 if np.cos(rad) >= 0 else -1.0
                sy = 1.0 if np.sin(rad) >= 0 else -1.0
                ra = VMobject(color=SLATE, stroke_width=3)
                ra.set_points_as_corners([
                    foot + np.array([-sx * 0.22, 0, 0]),
                    foot + np.array([-sx * 0.22, sy * 0.22, 0]),
                    foot + np.array([0, sy * 0.22, 0]),
                ])
                grp.add(ra)
            return grp

        projections = always_redraw(build_projections)

        # لوحة القياسات الحيّة (HUD) منفصلة عن العجلة
        hud_bg = RoundedRectangle(
            width=3.90, height=4.85, corner_radius=0.22,
            fill_color="#FFFFFF", fill_opacity=0.98,
            stroke_color=EMERALD, stroke_width=3.5,
        ).move_to([3.80, 0.25, 0])
        hud_title = Text("UNIT CIRCLE LIVE", font="Segoe UI", font_size=21, weight=BOLD, color=EMERALD_DARK).move_to([3.80, 2.15, 0])
        hud_div = Line([2.15, 1.80, 0], [5.45, 1.80, 0], color=GRID, stroke_width=2.5)

        k_theta = Text("θ", font="Segoe UI", font_size=26, weight=BOLD, color=AMBER).move_to([2.15, 1.25, 0], aligned_edge=LEFT)
        k_cos = Text("cos θ (x)", font="Segoe UI", font_size=21, weight=BOLD, color=BLUE).move_to([2.15, 0.50, 0], aligned_edge=LEFT)
        k_sin = Text("sin θ (y)", font="Segoe UI", font_size=21, weight=BOLD, color=RED).move_to([2.15, -0.25, 0], aligned_edge=LEFT)
        k_tan = Text("tan θ", font="Segoe UI", font_size=21, weight=BOLD, color=PURPLE).move_to([2.15, -1.00, 0], aligned_edge=LEFT)

        def val_text(label: str, y: float, color: str):
            return Text(label, font="Segoe UI", font_size=24, weight=BOLD, color=color).move_to([5.48, y, 0], aligned_edge=RIGHT)

        v_theta = always_redraw(lambda: val_text(f"{int(round(theta.get_value() % 360))}°", 1.25, AMBER))
        v_cos = always_redraw(lambda: val_text(fmt_val(np.cos(np.deg2rad(theta.get_value()))), 0.50, BLUE))
        v_sin = always_redraw(lambda: val_text(fmt_val(np.sin(np.deg2rad(theta.get_value()))), -0.25, RED))
        v_tan = always_redraw(lambda: val_text(
            "UNDEF" if abs(np.cos(np.deg2rad(theta.get_value()))) < 0.03
            else fmt_val(np.tan(np.deg2rad(theta.get_value()))),
            -1.00, PURPLE,
        ))

        def build_q_badge():
            q = int((theta.get_value() % 360) // 90)
            pill = RoundedRectangle(width=3.20, height=0.68, corner_radius=0.14, fill_color=q_colors[q], fill_opacity=0.16, stroke_color=q_colors[q], stroke_width=3)
            txt = Text(q_names[q], font="Segoe UI", font_size=22, weight=BOLD, color=q_colors[q])
            return VGroup(pill, txt).move_to([3.80, -1.72, 0])

        q_badge = always_redraw(build_q_badge)
        hud_static = VGroup(hud_bg, hud_title, hud_div, k_theta, k_cos, k_sin, k_tan)

        # التسلسل الزمني مطابق لصوت الافتتاحية (37.0 ثانية)
        self.add(grid, q_sectors)
        self.play(
            FadeIn(grass),
            Create(ground),
            FadeIn(frame_legs),
            Create(outer_rim),
            Create(inner_rim),
            run_time=2.2,
        )
        self.add(wheel_dynamic, hub)
        self.play(theta.animate.set_value(42.0), run_time=2.0, rate_func=smooth)
        self.wait(0.8)

        self.play(Create(axes_grp), FadeIn(q_badges), FadeIn(hud_static), run_time=1.5)
        self.add(projections, v_theta, v_cos, v_sin, v_tan, q_badge)
        self.play(theta.animate.set_value(60.0), run_time=2.5, rate_func=smooth)
        self.play(theta.animate.set_value(30.0), run_time=2.5, rate_func=smooth)
        self.play(theta.animate.set_value(45.0), run_time=2.5, rate_func=smooth)

        # الربع الأول
        self.play(
            q_sectors[0].animate.set_fill(opacity=0.22),
            q_badges[0][0].animate.set_fill(q_colors[0], opacity=0.22),
            run_time=0.5,
        )
        self.play(theta.animate.set_value(58.0), run_time=1.0, rate_func=smooth)
        self.wait(2.0)

        # الربع الثاني
        self.play(
            q_sectors[0].animate.set_fill(opacity=0.05),
            q_badges[0][0].animate.set_fill("#FFFFFF", opacity=0.92),
            q_sectors[1].animate.set_fill(opacity=0.24),
            q_badges[1][0].animate.set_fill(q_colors[1], opacity=0.22),
            theta.animate.set_value(135.0),
            run_time=1.5,
            rate_func=smooth,
        )
        self.wait(2.5)

        # الربع الثالث
        self.play(
            q_sectors[1].animate.set_fill(opacity=0.05),
            q_badges[1][0].animate.set_fill("#FFFFFF", opacity=0.92),
            q_sectors[2].animate.set_fill(opacity=0.24),
            q_badges[2][0].animate.set_fill(q_colors[2], opacity=0.22),
            theta.animate.set_value(225.0),
            run_time=1.8,
            rate_func=smooth,
        )
        self.wait(5.2)

        # الربع الرابع
        self.play(
            q_sectors[2].animate.set_fill(opacity=0.05),
            q_badges[2][0].animate.set_fill("#FFFFFF", opacity=0.92),
            q_sectors[3].animate.set_fill(opacity=0.24),
            q_badges[3][0].animate.set_fill(q_colors[3], opacity=0.22),
            theta.animate.set_value(315.0),
            run_time=1.5,
            rate_func=smooth,
        )
        self.wait(2.0)

        # ختام الافتتاحية بإضاءة الأرباع الأربعة
        self.play(
            *[s.animate.set_fill(opacity=0.14) for s in q_sectors],
            *[q_badges[i][0].animate.set_fill(q_colors[i], opacity=0.20) for i in range(4)],
            theta.animate.set_value(395.0),
            run_time=3.5,
            rate_func=smooth,
        )
        self.wait(1.5)