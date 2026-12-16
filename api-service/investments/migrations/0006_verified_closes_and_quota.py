from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("investments", "0005_asset_quote_attempt")]

    operations = [
        migrations.AddField(
            model_name="quotedprice",
            name="verified",
            field=models.BooleanField(default=False),
        ),
        migrations.CreateModel(
            name="QuoteQuota",
            fields=[
                ("provider", models.CharField(max_length=30, primary_key=True, serialize=False)),
                ("minute", models.DateTimeField()),
                ("minute_used", models.PositiveIntegerField(default=0)),
                ("day_used", models.PositiveIntegerField(default=0)),
            ],
        ),
    ]
