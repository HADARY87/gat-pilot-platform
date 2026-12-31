from manim import *

SKY_BG = "#F8FAFC"
SKY_PRIMARY = "#0284C7"
SKY_DARK = "#0369A1"
SKY_LIGHT = "#E0F2FE"
RED_FORCE = "#DC2626"
AMBER_ACC = "#B45309"


class NewtonConceptIntro(Scene):
    def construct(self):
        self.camera.background_color = SKY_BG

        ground = Line(LEFT * 6, RIGHT * 6, color=SKY_DARK, stroke_width=6).shift(DOWN * 1.45)
        ticks = VGroup(*[
            Line(UP * 0.12, DOWN * 0.12, color=SKY_DARK, stroke_width=2).move_to(
                ground.get_start() + RIGHT * (i * 0.8) + DOWN * 0.15
            ).rotate(-PI / 4)
            for i in range(16)
        ])

        body = RoundedRectangle(width=2.5, height=1.35, corner_radius=0.18, fill_color=SKY_PRIMARY, fill_opacity=1, stroke_color=SKY_DARK, stroke_width=4)
        w1 = Circle(radius=0.28, fill_color=SKY_DARK, fill_opacity=1, stroke_color=SKY_DARK).move_to(body.get_bottom() + LEFT * 0.72 + DOWN * 0.15)
        w2 = Circle(radius=0.28, fill_color=SKY_DARK, fill_opacity=1, stroke_color=SKY_DARK).move_to(body.get_bottom() + RIGHT * 0.72 + DOWN * 0.15)
        m_txt = Text("m", font="Consolas", weight=BOLD, font_size=38, color=WHITE).move_to(body.get_center())
        cart = VGroup(body, w1, w2, m_txt).move_to(LEFT * 1.1 + DOWN * 0.5)

        self.play(Create(ground), FadeIn(ticks), FadeIn(cart, shift=UP * 0.3), run_time=1.8)
        self.wait(0.8)

        # قوتان عامتان بدون حرق أرقام المثال
        f1 = Arrow(cart.get_right(), cart.get_right() + RIGHT * 2.5, buff=0.05, color=SKY_PRIMARY, stroke_width=9, max_tip_length_to_length_ratio=0.18)
        f1_lbl = Text("F_1", font="Consolas", weight=BOLD, font_size=34, color=SKY_PRIMARY).next_to(f1, UP, buff=0.2)
        f2 = Arrow(cart.get_left(), cart.get_left() + LEFT * 1.5, buff=0.05, color=RED_FORCE, stroke_width=8, max_tip_length_to_length_ratio=0.25)
        f2_lbl = Text("F_2", font="Consolas", weight=BOLD, font_size=34, color=RED_FORCE).next_to(f2, UP, buff=0.2).shift(LEFT * 0.2)
        self.play(GrowArrow(f1), FadeIn(f1_lbl), GrowArrow(f2), FadeIn(f2_lbl), run_time=1.6)
        self.wait(2.2)

        # القوة المحصّلة والتسارع
        f_net = Arrow(cart.get_top() + UP * 0.85 + LEFT * 0.5, cart.get_top() + UP * 0.85 + RIGHT * 2.0, buff=0, color=SKY_DARK, stroke_width=10)
        f_net_lbl = Text("F_net = F_1 - F_2", font="Consolas", weight=BOLD, font_size=32, color=SKY_DARK).next_to(f_net, UP, buff=0.18)
        self.play(GrowArrow(f_net), FadeIn(f_net_lbl), run_time=1.4)

        moving = VGroup(cart, f1, f1_lbl, f2, f2_lbl, f_net, f_net_lbl)
        self.play(moving.animate.shift(RIGHT * 1.9), rate_func=rate_functions.ease_in_quad, run_time=2.2)

        law_box = RoundedRectangle(width=4.8, height=0.88, corner_radius=0.16, fill_color=SKY_LIGHT, fill_opacity=1, stroke_color=SKY_PRIMARY, stroke_width=3).to_edge(UP, buff=0.35)
        law_txt = Text("F_net = m * a", font="Consolas", weight=BOLD, font_size=36, color=SKY_DARK).move_to(law_box.get_center())
        self.play(FadeIn(law_box), FadeIn(law_txt), run_time=1.0)
        self.wait(16.0)


class NewtonHorizExample(Scene):
    def construct(self):
        self.camera.background_color = SKY_BG

        ground = Line(LEFT * 6, RIGHT * 6, color=SKY_DARK, stroke_width=6).shift(DOWN * 1.45)
        ticks = VGroup(*[
            Line(UP * 0.12, DOWN * 0.12, color=SKY_DARK, stroke_width=2).move_to(
                ground.get_start() + RIGHT * (i * 0.8) + DOWN * 0.15
            ).rotate(-PI / 4)
            for i in range(16)
        ])

        body = RoundedRectangle(width=2.6, height=1.35, corner_radius=0.18, fill_color=SKY_PRIMARY, fill_opacity=1, stroke_color=SKY_DARK, stroke_width=4)
        w1 = Circle(radius=0.28, fill_color=SKY_DARK, fill_opacity=1, stroke_color=SKY_DARK).move_to(body.get_bottom() + LEFT * 0.75 + DOWN * 0.15)
        w2 = Circle(radius=0.28, fill_color=SKY_DARK, fill_opacity=1, stroke_color=SKY_DARK).move_to(body.get_bottom() + RIGHT * 0.75 + DOWN * 0.15)
        m_txt = Text("m = 4 kg", font="Consolas", weight=BOLD, font_size=30, color=WHITE).move_to(body.get_center())
        cart = VGroup(body, w1, w2, m_txt).move_to(LEFT * 1.1 + DOWN * 0.5)

        # 0.0s - 1.8s (48.0s - 49.8s)
        self.play(Create(ground), FadeIn(ticks), FadeIn(cart, shift=UP * 0.3), run_time=1.8)
        self.wait(0.4)

        # 2.2s (50.2s): سهم قوة السحب يميناً 20 N
        f_pull = Arrow(cart.get_right(), cart.get_right() + RIGHT * 2.6, buff=0.05, color=SKY_PRIMARY, stroke_width=9, max_tip_length_to_length_ratio=0.18)
        f_pull_lbl = Text("F = 20 N", font="Consolas", weight=BOLD, font_size=32, color=SKY_PRIMARY).next_to(f_pull, UP, buff=0.22).shift(RIGHT * 0.15)
        f_pull_lbl.set_z_index(10)
        self.play(GrowArrow(f_pull), FadeIn(f_pull_lbl), run_time=1.2)
        self.wait(1.1)

        # 4.5s (52.5s): سهم الاحتكاك يساراً 4 N مع إزاحة النص يساراً لمنع اختفاء N
        f_fric = Arrow(cart.get_left(), cart.get_left() + LEFT * 1.85, buff=0.05, color=RED_FORCE, stroke_width=8, max_tip_length_to_length_ratio=0.24)
        f_fric_lbl = Text("f = 4 N", font="Consolas", weight=BOLD, font_size=32, color=RED_FORCE).next_to(f_fric, UP, buff=0.22).shift(LEFT * 0.35)
        f_fric_lbl.set_z_index(10)
        self.play(GrowArrow(f_fric), FadeIn(f_fric_lbl), run_time=1.2)
        self.wait(2.8)

        # 8.5s (56.5s): القوة المحصّلة وحركة العربة
        f_net = Arrow(cart.get_top() + UP * 0.95 + LEFT * 0.4, cart.get_top() + UP * 0.95 + RIGHT * 2.1, buff=0, color=SKY_DARK, stroke_width=10)
        f_net_lbl = Text("F_net = 16 N", font="Consolas", weight=BOLD, font_size=34, color=SKY_DARK).next_to(f_net, UP, buff=0.16)
        self.play(GrowArrow(f_net), FadeIn(f_net_lbl), run_time=1.2)

        moving = VGroup(cart, f_pull, f_pull_lbl, f_fric, f_fric_lbl, f_net, f_net_lbl)
        self.play(moving.animate.shift(RIGHT * 1.6), rate_func=rate_functions.ease_in_quad, run_time=1.8)
        self.wait(0.8)

        # 12.3s (60.3s): شارة التسارع النهائية
        acc_box = RoundedRectangle(width=4.8, height=0.85, corner_radius=0.16, fill_color=SKY_LIGHT, fill_opacity=1, stroke_color=SKY_PRIMARY, stroke_width=3).to_edge(UP, buff=0.3)
        acc_txt = Text("a = 16 / 4 = 4 m/s²", font="Consolas", weight=BOLD, font_size=32, color=SKY_DARK).move_to(acc_box.get_center())
        self.play(FadeIn(acc_box), FadeIn(acc_txt), run_time=0.9)
        self.wait(10.0)


class NewtonVertExample(Scene):
    def construct(self):
        self.camera.background_color = SKY_BG

        ceiling = Line(LEFT * 2.4, RIGHT * 2.4, color=SKY_DARK, stroke_width=8).to_edge(UP, buff=0.4)
        box = RoundedRectangle(width=2.3, height=1.5, corner_radius=0.16, fill_color=SKY_PRIMARY, fill_opacity=1, stroke_color=SKY_DARK, stroke_width=4).move_to(DOWN * 0.4)
        box_txt = Text("m = 10 kg", font="Consolas", weight=BOLD, font_size=30, color=WHITE).move_to(box.get_center())
        rope = always_redraw(lambda: Line(ceiling.get_center(), box.get_top(), color=SKY_DARK, stroke_width=5))

        # 0.0s - 1.8s (68.0s - 69.8s): ظهور الصندوق والحبل
        self.play(Create(ceiling), Create(rope), FadeIn(box), FadeIn(box_txt), run_time=1.8)

        # 1.8s - 2.8s (69.8s - 70.8s): مؤشر التسارع في أقصى اليمين
        a_arr = Arrow(RIGHT * 2.7 + DOWN * 0.85, RIGHT * 2.7 + UP * 0.75, buff=0, color=AMBER_ACC, stroke_width=8)
        a_lbl = Text("a = 2 m/s²", font="Consolas", weight=BOLD, font_size=30, color=AMBER_ACC).next_to(a_arr, RIGHT, buff=0.2)
        self.play(GrowArrow(a_arr), FadeIn(a_lbl), run_time=1.0)
        self.wait(8.7)

        # 11.5s (79.5s): سهم الوزن للأسفل W = 98 N متزامن مع 01:20
        w_arr = Arrow(box.get_bottom(), box.get_bottom() + DOWN * 1.75, buff=0.05, color=RED_FORCE, stroke_width=9, max_tip_length_to_length_ratio=0.2)
        w_lbl = Text("W = 98 N", font="Consolas", weight=BOLD, font_size=32, color=RED_FORCE).next_to(w_arr, LEFT, buff=0.28)
        self.play(GrowArrow(w_arr), FadeIn(w_lbl), run_time=1.2)
        self.wait(7.8)

        # 20.5s (88.5s): بطاقة المحصّلة في الزاوية العلوية اليسرى بعيداً عن أي تصادم
        fnet_box = RoundedRectangle(width=4.1, height=0.82, corner_radius=0.14, fill_color=SKY_LIGHT, fill_opacity=1, stroke_color=SKY_PRIMARY, stroke_width=3).to_corner(UL, buff=0.38)
        fnet_txt = Text("F_net = 20 N", font="Consolas", weight=BOLD, font_size=30, color=SKY_DARK).move_to(fnet_box.get_center())
        self.play(FadeIn(fnet_box), FadeIn(fnet_txt), run_time=1.0)
        self.wait(3.0)

        # 24.5s (92.5s): سهم الشد للأعلى T = 118 N متزامن مع 01:33 بدون أي تداخل
        t_arr = Arrow(box.get_top(), box.get_top() + UP * 1.85, buff=0.05, color=SKY_PRIMARY, stroke_width=10, max_tip_length_to_length_ratio=0.2)
        t_lbl = Text("T = 118 N", font="Consolas", weight=BOLD, font_size=34, color=SKY_PRIMARY).next_to(t_arr, LEFT, buff=0.28)
        self.play(GrowArrow(t_arr), FadeIn(t_lbl), run_time=1.2)

        lift_group = VGroup(box, box_txt, w_arr, w_lbl, t_arr, t_lbl)
        self.play(lift_group.animate.shift(UP * 0.5), rate_func=rate_functions.ease_in_out_sine, run_time=1.6)
        self.wait(10.0)