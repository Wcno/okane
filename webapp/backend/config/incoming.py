"""Reading what a client sends without trusting that it makes sense."""

import json


def read_json(body):
    """Return what a JSON body says; raise ValueError for anything this server cannot read."""
    try:
        return json.loads(body)
    except RecursionError as error:
        raise ValueError("The JSON is nested too deeply.") from error


def is_storable(text):
    """Whether PostgreSQL can keep the text: no null characters and no lone surrogates.

    JSON can carry both, as `\\u0000` and `\\ud800`, although neither is text a person types.
    """
    try:
        text.encode()
    except UnicodeEncodeError:
        return False
    return "\0" not in text
