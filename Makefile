.PHONY: setup test run-offline run-dry

setup:
	python -m pip install -r requirements.txt

test:
	python -m pytest -v

run-offline:
	python main.py "Why airplane windows have a tiny hole" --offline

run-dry:
	python main.py --topics topics.txt --count 3 --dry-run
