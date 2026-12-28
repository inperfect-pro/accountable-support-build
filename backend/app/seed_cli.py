"""`npm run seed`: puts the sample data back, after asking."""

from backend.app.db import database_path, open_database, reset_database


def main() -> None:
    path = database_path()
    print(f"This deletes everything in {path} and puts the sample data back.")
    try:
        answer = input("Continue? (y/N) ")
    except (EOFError, KeyboardInterrupt):
        answer = ""
    if answer.strip().lower() not in ("y", "yes"):
        print("Nothing changed.")
        return
    engine = open_database(path)
    reset_database(engine)
    engine.dispose()
    print("The sample data is back.")


if __name__ == "__main__":
    main()
