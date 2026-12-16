from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("investments", "0004_merge_prices_and_dividends")]

    operations = [
        migrations.AddField(
            model_name="asset",
            name="last_quote_attempt_at",
            field=models.DateTimeField(null=True),
        ),
    ]
