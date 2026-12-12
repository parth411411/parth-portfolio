from html.parser import HTMLParser
import os

class TagCounter(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.mismatch = []
        
    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, self.getpos()))
        
    def handle_endtag(self, tag):
        if not self.tags:
            print(f"Extra closing tag </{tag}> at line {self.getpos()[0]}, col {self.getpos()[1]}")
            return
        last_tag, pos = self.tags.pop()
        if last_tag != tag:
            print(f"Mismatch: opened <{last_tag}> at line {pos[0]} but closed </{tag}> at line {self.getpos()[0]}")

image_path = "case-study/piggypath.html"
if os.path.exists(image_path):
    with open(image_path, "r", encoding="utf-8") as f:
        content = f.read()
    parser = TagCounter()
    parser.feed(content)
    print("Unclosed tags at the end of parsing:")
    for t in parser.tags:
        print(t)
else:
    print("File not found")
