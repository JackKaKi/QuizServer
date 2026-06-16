package pl.kinga.quiz.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class PagesController {

    @GetMapping("/")
    public String root() {
        return "redirect:/uczestnik";
    }

    @GetMapping("/uczestnik")
    public String uczestnik() {
        return "uczestnik";
    }

    @GetMapping("/admin")
    public String admin() {
        return "admin";
    }

    @GetMapping("/tv")
    public String tv() {
        return "tv";
    }
}
