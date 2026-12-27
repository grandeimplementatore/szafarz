"""Porządek alfabetyczny języka polskiego (bez zależności od ustawień regionalnych serwera)."""

_ALPHABET = "aąbcćdeęfghijklłmnńoópqrsśtuvwxyzźż"
_ORDER = {letter: index for index, letter in enumerate(_ALPHABET)}


def polish_key(value: str) -> list[tuple[int, str]]:
    return [(_ORDER.get(ch, -1), ch) for ch in value.lower()]
