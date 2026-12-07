# talks/Makefile — 公開用リポジトリの手入れ (取り決めは PUBLISHING.md)
# Hugo のサイト (hugo.toml がある．2026-12-07 から) では static/ の meta.yml から hugo で docs/ を組む．
# hugo.toml が無ければ旧形式 (主題がリポジトリの直下．tools/build-index.py が index.html を作る．試験の写しが使う)．
UV   ?= uv
HUGO ?= hugo
SITE := $(if $(wildcard hugo.toml),hugo,index)
TOP  := $(if $(filter hugo,$(SITE)),static/,)

.PHONY: help index check
help:
	@echo "make index   各講演の meta.yml から頁を作り直す (hugo で docs/．旧形式は index.html)"
	@echo "make check   公開済みの全講演を tools/check.py で調べ直す"

index:
ifeq ($(SITE),hugo)
	$(HUGO) --quiet
else
	$(UV) run --quiet --script tools/build-index.py .
endif

check:
	@dirs=`ls -d $(TOP)*/meta.yml 2>/dev/null | sed 's|/meta.yml||'`; \
	if [ -z "$$dirs" ]; then echo "講演はまだない"; else $(UV) run --quiet --script tools/check.py $$dirs; fi
