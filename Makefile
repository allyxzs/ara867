.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara867 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara867 demo

grafico:
	./bin/ara867 grafico assets/grafico.svg

serve:
	./bin/ara867 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara867 grafico /tmp/ara867-grafico-check.svg
	diff assets/grafico.svg /tmp/ara867-grafico-check.svg
	./bin/ara867 analisar exemplo/faixas-demo.json > /dev/null
	./bin/ara867 demo > /dev/null

clean:
	rm -rf node_modules dist
